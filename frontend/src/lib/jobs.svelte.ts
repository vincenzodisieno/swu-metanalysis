import { Transmit } from '@adonisjs/transmit-client';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { toastState } from '$lib/toast.svelte';
import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import { jobLabel } from '$lib/job-name';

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

export function startJobStream(userId: number) {
	if (transmit || typeof window === 'undefined') return;
	transmit = new Transmit({ baseUrl: window.location.origin });
	const subscription = transmit.subscription(`jobs/${userId}`);
	subscription.create();
	subscription.onMessage<JobEvent>(handle);
	void restoreActive();
}
