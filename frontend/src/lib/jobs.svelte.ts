import { Transmit } from '@adonisjs/transmit-client';
import { SvelteMap } from 'svelte/reactivity';
import { toastState } from '$lib/toast.svelte';
import { m } from '$lib/paraglide/messages';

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

function handle(event: JobEvent) {
	const jobId = event.jobId;
	if (!jobId) return;

	const status = event.status ?? 'unknown';
	const terminal = status === 'completed' || status === 'failed';
	const variant = status === 'failed' ? 'error' : status === 'completed' ? 'success' : 'info';
	const progress = !terminal && typeof event.progress === 'number' ? event.progress : null;

	const header = `${event.jobName ?? 'Job'} — ${statusLabel(status)}`;
	let message = header;
	if (!terminal && event.message) message = `${header}\n${event.message}`;
	if (status === 'failed' && event.message) message = `${header}: ${event.message}`;

	const duration = 0;
	const existing = toastByJob.get(jobId);
	if (existing !== undefined) {
		toastState.update(existing, { message, variant, duration, progress });
		if (terminal) toastByJob.delete(jobId);
	} else {
		const id = toastState.add(message, variant, duration, progress);
		if (!terminal) toastByJob.set(jobId, id);
	}
}

export function startJobStream() {
	if (transmit || typeof window === 'undefined') return;
	transmit = new Transmit({ baseUrl: window.location.origin });
	const subscription = transmit.subscription('jobs');
	subscription.create();
	subscription.onMessage<JobEvent>(handle);
}
