import { jobHasSettled, trackJob } from '$lib/jobs.svelte';
import { m } from '$lib/paraglide/messages';
import { api } from '$lib/services/client';
import type { SocialPage, SocialPost } from '$lib/social';
import { toastState } from '$lib/toast.svelte';
import type { FeedSlot, SocialState } from '$shared/social';

export type SocialPageState = ReturnType<typeof createSocialPage>;

/** The Instagram page as whoever runs it sees it, and everything they can do from there. */
export function createSocialPage() {
	let page = $state.raw<SocialPage | null>(null);
	let failed = $state(false);
	let busy = $state(false);
	let publishingRun = $state<string | null>(null);

	async function load() {
		const [result, error] = await api.request('social.social.index', {}).safe();
		failed = Boolean(error);
		if (!error) page = result.data;
	}

	/** Every change answers with the whole page. Says whether it went through. */
	async function change(answered: Promise<[{ data: SocialPage }, null] | [null, unknown]>) {
		busy = true;
		const [result, error] = await answered;
		busy = false;
		if (error || !result) {
			toastState.error(m.common_error_generic());
			return false;
		}
		page = result.data;
		return true;
	}

	/** Says whether it was taken: a secret that is refused is explained next to its field. */
	async function connect(answered: Promise<[{ data: SocialPage }, null] | [null, unknown]>) {
		const [result, error] = await answered;
		if (error || !result) return false;
		page = result.data;
		return true;
	}

	async function publish(asked: Promise<[{ jobId?: string | null }, null] | [null, unknown]>) {
		busy = true;
		const [result, error] = await asked;
		busy = false;
		if (error || !result) {
			toastState.error(m.common_error_generic());
			return;
		}
		if (!result.jobId) return;
		trackJob(result.jobId, m.social_publishing());
		publishingRun = result.jobId;
	}

	$effect(() => void load());

	// What went out, and what did not, is known once the queue is done with it.
	$effect(() => {
		if (!publishingRun || !jobHasSettled(publishingRun)) return;
		publishingRun = null;
		void load();
	});

	return {
		get page() {
			return page;
		},
		get failed() {
			return failed;
		},
		get busy() {
			return busy;
		},
		/** From the click until the queue is done: nothing is asked to go out twice. */
		get publishing() {
			return publishingRun !== null;
		},
		get connected() {
			return Boolean(page?.account);
		},
		connectAccount: (token: string) =>
			connect(api.request('social.social.connect', { body: { token } }).safe()),
		disconnectAccount: () => change(api.request('social.social.disconnect', {}).safe()),
		connectChannel: (webhook: string) =>
			connect(api.request('social.social.connect_channel', { body: { webhook } }).safe()),
		disconnectChannel: () => change(api.request('social.social.disconnect_channel', {}).safe()),
		writeDay: (day: string) => change(api.request('social.social.write', { body: { day } }).safe()),
		rewrite: (post: SocialPost) =>
			change(
				api
					.request('social.social.write', { body: { day: post.day, slot: post.slot as FeedSlot } })
					.safe()
			),
		answer: (
			post: SocialPost,
			body: { caption?: string; state?: Exclude<SocialState, 'failed'> }
		) => change(api.request('social.social.answer', { params: { id: post.id }, body }).safe()),
		publish: (post: SocialPost) =>
			publish(api.request('social.social.publish', { params: { id: post.id } }).safe()),
		publishDay: (day: string) =>
			publish(api.request('social.social.publish_day', { body: { day } }).safe())
	};
}
