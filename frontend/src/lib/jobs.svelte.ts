import { Transmit } from '@adonisjs/transmit-client';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { toastState } from '$lib/toast.svelte';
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
	toastByJob.delete(jobId);
	void api.request('jobs.jobs.dismiss', { params: { jobId } }).safe();
}

function handle(event: JobEvent) {
	const jobId = event.jobId;
	if (!jobId || dismissedJobs.has(jobId)) return;

	const status = event.status ?? 'unknown';
	const terminal = status === 'completed' || status === 'failed';
	const variant = status === 'failed' ? 'error' : status === 'completed' ? 'success' : 'info';
	const progress = !terminal && typeof event.progress === 'number' ? event.progress : null;

	const header = `${jobLabel(event.jobName) || m.jobs_title()} — ${statusLabel(status)}`;
	let message = header;
	if (!terminal && event.message) message = `${header}\n${event.message}`;
	if (status === 'failed' && event.message) message = `${header}: ${event.message}`;

	const duration = 0;
	const existing = toastByJob.get(jobId);
	if (existing !== undefined) {
		toastState.update(existing, { message, variant, duration, progress });
		if (terminal) toastByJob.delete(jobId);
	} else {
		const id = toastState.add(message, variant, duration, progress, () => persistDismiss(jobId));
		if (!terminal) toastByJob.set(jobId, id);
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
 * Re-reads what the stream may have missed.
 *
 * The event stream has no replay: an event published while the connection was
 * down is gone, which on a phone is the normal case - locking the screen or
 * switching apps drops the connection, and the job that finished meanwhile
 * would leave its toast saying "running" forever. So every time the page comes
 * back to the foreground, the runs being tracked are asked for their real
 * state, and any run started elsewhere is picked up by restoreActive().
 */
async function resync() {
	await restoreActive();

	const tracked = [...toastByJob.keys()];
	if (tracked.length === 0) return;

	const [result, error] = await api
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
	subscription.create();
	subscription.onMessage<JobEvent>(handle);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') void resync();
	});
	void restoreActive();
}
