import { Transmit } from '@adonisjs/transmit-client';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { toastState, type ToastPatch } from '$lib/toast.svelte';
import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import { jobLabel } from '$lib/job-name';
import { encodeListQuery } from '$shared/list_query';

type JobEvent = {
	jobId?: string;
	jobName?: string;
	status?: string;
	progress?: number;
	message?: string;
	error?: string | null;
};

let transmit: Transmit | null = null;
const toastByJob = new SvelteMap<string, number>();
const dismissedJobs = new SvelteSet<string>();
// The polled state of a run carries no detail line - job_runs stores none - so
// an event without one means "unchanged", not "cleared". Without this the poll
// wiped the progress text of a still-running job every few seconds, leaving it
// on the bare status until the next stream event.
const detailByJob = new SvelteMap<string, string>();
// Which runs the poll still has a question about. Kept apart from toastByJob,
// which outlives them: a failed run is retried, and forgetting its toast at the
// terminal event left the retry with nowhere to go but a second toast beside
// the red one - the same job on screen twice, one of them permanently wrong.
const pendingJobs = new SvelteSet<string>();
// The terminal status each run has already been shown with.
//
// A run ends once, but the same ending reaches here more than once - the stream
// redelivers on reconnect, and the poll re-reads the same row - and a toast for
// a run that is over has nothing left to say. Without this a repeated
// 'completed' opened a fresh toast every time, which is the wall of identical
// green boxes. A retry still gets through: what is ignored is the same ending
// twice, not a different one.
const settledJobs = new SvelteMap<string, string>();

/**
 * Playwright reports a timeout with its whole call log attached - a dozen lines
 * that fill the screen and push every other toast off it. The first line is the
 * failure; the run's page keeps the rest.
 */
const DETAIL_CHARS = 160;
function summarize(detail: string): string {
	const line = detail.split('\n')[0].trim();
	return line.length > DETAIL_CHARS ? `${line.slice(0, DETAIL_CHARS - 1)}…` : line;
}

function statusLabel(status: string): string {
	switch (status) {
		case 'queued':
			return m.jobs_status_queued();
		case 'running':
			return m.jobs_status_running();
		case 'completed':
			return m.jobs_status_completed();
		case 'failed':
			return m.jobs_status_failed();
		default:
			return status;
	}
}

function persistDismiss(jobId: string) {
	dismissedJobs.add(jobId);
	untrack(jobId);
	toastByJob.delete(jobId);
	void api.request('jobs.jobs.dismiss', { params: { jobId } }).safe();
}

function handle(event: JobEvent) {
	const jobId = event.jobId;
	if (!jobId || dismissedJobs.has(jobId)) return;

	const status = event.status ?? 'unknown';
	const terminal = status === 'completed' || status === 'failed';
	if (terminal && settledJobs.get(jobId) === status) return;
	if (terminal) settledJobs.set(jobId, status);
	else settledJobs.delete(jobId);

	const variant = status === 'failed' ? 'error' : status === 'completed' ? 'success' : 'info';

	if (!terminal && event.message) detailByJob.set(jobId, event.message);
	// A terminal event says what went wrong itself; anything held from while it
	// ran describes a step it has since left behind.
	const raw = terminal ? event.message : (event.message ?? detailByJob.get(jobId));
	const detail = raw ? summarize(raw) : undefined;

	const header = `${jobLabel(event.jobName) || m.jobs_title()} — ${statusLabel(status)}`;
	let message = header;
	if (!terminal && detail) message = `${header}\n${detail}`;
	if (status === 'failed' && detail) message = `${header}: ${detail}`;

	// A finished run stays until it is read; a failed one all the more so. Only a
	// success is allowed to leave on its own.
	const duration = status === 'completed' ? 8000 : 0;
	const held = toastByJob.get(jobId);
	// The toast a success left on its own is gone from the list while the id is
	// still held here, and updating a dismissed id writes to nothing.
	const existing = toastState.toasts.some((toast) => toast.id === held) ? held : undefined;
	if (existing !== undefined) {
		// Progress is only touched by an event that carries one. The polled state
		// of a run has no progress in it - job_runs stores none - so patching it
		// unconditionally emptied the bar and the detail line of a job that was
		// still running, every few seconds.
		const patch: ToastPatch = { message, variant, duration };
		if (terminal) patch.progress = null;
		else if (typeof event.progress === 'number') patch.progress = event.progress;

		toastState.update(existing, patch);
		if (terminal) untrack(jobId);
		else track(jobId, existing);
	} else {
		const progress = !terminal && typeof event.progress === 'number' ? event.progress : null;
		const id = toastState.add(message, variant, duration, progress, () => persistDismiss(jobId));
		toastByJob.set(jobId, id);
		if (!terminal) track(jobId, id);
	}
}

async function restoreActive() {
	const [result, error] = await api.request('jobs.jobs.active', {}).safe();
	if (error) return;
	for (const run of result.data) {
		handle({ jobId: run.jobId, jobName: run.jobName, status: run.status });
	}
}

/**
 * Polling is the source of truth for a toast; the stream only makes it quicker.
 *
 * A dropped event is gone - there is no replay - and the connection drops for
 * reasons the page cannot see: a phone locking, a proxy closing an idle stream,
 * a deploy restarting the backend. Waiting for the next event in those cases
 * left every toast frozen on "running" for good, which is what production
 * looked like. So while any run is tracked its real state is re-read on a
 * timer, and the stream just fills the gaps between two reads.
 */
const POLL_MS = 5000;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let syncing = false;

function track(jobId: string, toastId: number) {
	toastByJob.set(jobId, toastId);
	pendingJobs.add(jobId);
	if (pollTimer === null && typeof window !== 'undefined')
		pollTimer = setInterval(() => void syncTracked(), POLL_MS);
}

// The timer stops with the last tracked run rather than idling for the session:
// nothing is being waited for, so every tick would be a request answering a
// question nobody asked.
function untrack(jobId: string) {
	pendingJobs.delete(jobId);
	detailByJob.delete(jobId);
	if (pendingJobs.size > 0 || pollTimer === null) return;
	clearInterval(pollTimer);
	pollTimer = null;
}

async function syncTracked() {
	const tracked = [...pendingJobs];
	if (tracked.length === 0 || syncing) return;

	syncing = true;
	let response;
	try {
		response = await api
			.request('jobRuns.job_runs.index', {
				query: {
					perPage: tracked.length,
					q: encodeListQuery({
						filters: [{ field: 'jobId', operator: 'in', value: tracked }],
						sort: []
					})
				}
			})
			.safe();
	} finally {
		syncing = false;
	}

	const [result, error] = response;
	if (error) return;

	for (const run of result.data) {
		handle({
			jobId: run.jobId,
			jobName: run.jobName,
			status: run.status,
			// Only when the run is actually failing on it. The column outlives the
			// attempt that wrote it - maxRetries means a run goes back to 'running'
			// with its last error still stored - and reading it unconditionally put
			// a stack trace under "running", every poll, for the rest of the run.
			message: run.status === 'failed' ? (run.error ?? undefined) : undefined
		});
	}
}

/**
 * Everything the page may have missed: the runs it tracks, plus any run started
 * somewhere else - another tab, another device - that restoreActive() picks up.
 */
async function resync() {
	await restoreActive();
	await syncTracked();
}

/**
 * The toast for a job the reader has just started, without waiting for the
 * stream to say so: the dispatch answers with the job id, and the queued event
 * that crosses the wire at the same moment is lost if the subscription is not
 * up yet. Keyed by job id, so the first real event updates this toast rather
 * than adding a second one.
 */
export function trackJob(jobId: string, jobName: string) {
	handle({ jobId, jobName, status: 'queued' });
}

/** Whether a run is over, for a page that shows what it changed. */
export const jobHasSettled = (jobId: string): boolean => settledJobs.has(jobId);

export function startJobStream(userId: number) {
	if (transmit || typeof window === 'undefined') return;
	transmit = new Transmit({ baseUrl: window.location.origin });
	const subscription = transmit.subscription(`jobs/${userId}`);
	// A failed subscribe is not fatal - the poll carries the toasts on its own -
	// but it is worth saying out loud, because everything then arrives seconds
	// late for a reason nothing else in the UI shows.
	const subscribe = () =>
		subscription.forceCreate().catch((error: unknown) => {
			console.warn('job stream unavailable', error);
		});

	subscription.onMessage<JobEvent>(handle);

	// Re-subscribed on every connect, not once at startup: the server holds the
	// channel map in memory, so a backend restart - a deploy - leaves the client
	// happily connected to a stream that will never mention it again.
	transmit.on('connected', () => {
		void subscribe();
		void resync();
	});
	void subscribe();

	// The other two moments where the stream has probably missed something.
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') void resync();
	});
	window.addEventListener('online', () => void resync());

	void restoreActive();
}
