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
	void api.request('jobs.jobs.dismiss', { params: { jobId } }).safe();
}

function handle(event: JobEvent) {
	const jobId = event.jobId;
	if (!jobId || dismissedJobs.has(jobId)) return;

	const status = event.status ?? 'unknown';
	const terminal = status === 'completed' || status === 'failed';
	const variant = status === 'failed' ? 'error' : status === 'completed' ? 'success' : 'info';

	const header = `${jobLabel(event.jobName) || m.jobs_title()} — ${statusLabel(status)}`;
	let message = header;
	if (!terminal && event.message) message = `${header}\n${event.message}`;
	if (status === 'failed' && event.message) message = `${header}: ${event.message}`;

	const duration = 0;
	const existing = toastByJob.get(jobId);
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
	} else {
		const progress = !terminal && typeof event.progress === 'number' ? event.progress : null;
		const id = toastState.add(message, variant, duration, progress, () => persistDismiss(jobId));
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
	if (pollTimer === null && typeof window !== 'undefined')
		pollTimer = setInterval(() => void syncTracked(), POLL_MS);
}

// The timer stops with the last tracked run rather than idling for the session:
// nothing is being waited for, so every tick would be a request answering a
// question nobody asked.
function untrack(jobId: string) {
	toastByJob.delete(jobId);
	if (toastByJob.size > 0 || pollTimer === null) return;
	clearInterval(pollTimer);
	pollTimer = null;
}

async function syncTracked() {
	const tracked = [...toastByJob.keys()];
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
			message: run.error ?? undefined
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
