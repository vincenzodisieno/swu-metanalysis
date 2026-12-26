<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Send from '@lucide/svelte/icons/send';
	import { copyText } from '$lib/deck-export';
	import { trackJob } from '$lib/jobs.svelte';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import {
		postName,
		SOCIAL_STATE_BADGES,
		takePictures,
		type SocialPage,
		type SocialPost
	} from '$lib/social';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { CAPTION_LIMIT, type FeedSlot, type SocialState } from '$shared/social';

	/**
	 * One post: its pictures, its caption, and what can still be done with it. `titled`
	 * is off where the row that opens it already says which day it is.
	 */
	let {
		post,
		connected,
		titled = false,
		onchange
	}: {
		post: SocialPost;
		connected: boolean;
		titled?: boolean;
		onchange: (page: SocialPage) => void;
	} = $props();

	let edited = $state<string | null>(null);
	let busy = $state(false);

	const caption = $derived(edited ?? post.caption);
	const isOut = $derived(post.state === 'published');
	const status = $derived(SOCIAL_STATE_BADGES[post.state]);

	async function answer(body: { caption?: string; state?: Exclude<SocialState, 'failed'> }) {
		await change(api.request('social.social.answer', { params: { id: post.id }, body }).safe());
	}

	async function rewrite() {
		const body = { day: post.day, slot: post.slot as FeedSlot };
		await change(api.request('social.social.rewrite', { body }).safe());
	}

	async function change(answered: Promise<[{ data: SocialPage }, null] | [null, unknown]>) {
		busy = true;
		const [result, error] = await answered;
		busy = false;
		if (error || !result) {
			toastState.error(m.common_error_generic());
			return;
		}
		edited = null;
		onchange(result.data);
	}

	async function publish() {
		busy = true;
		const [result, error] = await api
			.request('social.social.publish', { params: { id: post.id } })
			.safe();
		busy = false;
		if (error) toastState.error(m.common_error_generic());
		else if (result.jobId) trackJob(result.jobId, m.social_publishing());
	}

	async function copy() {
		if (await copyText(caption)) toastState.success(m.social_caption_copied());
		else toastState.error(m.common_error_generic());
	}

	async function take() {
		busy = true;
		await takePictures(post).catch(() => toastState.error(m.common_error_generic()));
		busy = false;
	}
</script>

<div class="flex flex-col gap-4 p-4">
	<div class="flex flex-wrap items-center gap-x-3 gap-y-1 empty:hidden">
		{#if titled}
			<h3 class="font-display text-lg font-semibold">
				{formatDate(post.day)}, {postName(post)}
			</h3>
			<Badge variant={status.badge}>{status.label()}</Badge>
		{/if}
		{#if post.permalink}
			<a
				class="inline-flex items-center gap-1 text-sm text-primary hover:underline"
				href={post.permalink}
				target="_blank"
				rel="noreferrer external"
			>
				{m.social_open()}
				<ExternalLink class="size-3.5" aria-hidden="true" />
			</a>
		{/if}
	</div>

	{#if post.state === 'failed' && post.error}
		<p class="text-sm text-destructive">{post.error}</p>
	{/if}

	<ul class="scrollbar-visible -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
		{#each post.pictures as address, index (address)}
			<li class="shrink-0 snap-start">
				<img
					src={address}
					alt={m.social_picture({ number: index + 1 })}
					width="1080"
					height="1350"
					loading="lazy"
					class="h-80 w-64 rounded-md bg-muted object-cover"
				/>
			</li>
		{/each}
	</ul>

	<textarea
		aria-label={m.social_caption()}
		rows="8"
		maxlength={CAPTION_LIMIT}
		readonly={isOut}
		value={caption}
		oninput={(event) => (edited = event.currentTarget.value)}
		class="w-full max-w-[75ch] rounded-md border border-input bg-background p-3 text-base leading-relaxed outline-none focus:border-ring sm:text-sm"
	></textarea>

	<div class="flex flex-wrap gap-2">
		{#if edited !== null && edited !== post.caption}
			<Button disabled={busy || !edited.trim()} onclick={() => answer({ caption: caption.trim() })}>
				{m.common_save()}
			</Button>
		{/if}
		{#if connected && !isOut && post.state !== 'skipped'}
			<Button disabled={busy} onclick={publish}>
				<Send class="size-4" aria-hidden="true" />
				{m.social_publish()}
			</Button>
		{/if}
		<Button variant="outline" disabled={busy} onclick={take}>
			<Download class="size-4" aria-hidden="true" />
			{m.social_download()}
		</Button>
		<Button variant="outline" onclick={copy}>
			<Copy class="size-4" aria-hidden="true" />
			{m.social_copy_caption()}
		</Button>
		{#if !isOut}
			<Button variant="outline" disabled={busy} onclick={rewrite}>
				<RefreshCw class="size-4" aria-hidden="true" />
				{m.social_rewrite()}
			</Button>
			{#if post.state === 'skipped'}
				<Button variant="ghost" disabled={busy} onclick={() => answer({ state: 'ready' })}>
					{m.social_restore()}
				</Button>
			{:else}
				<Button variant="ghost" disabled={busy} onclick={() => answer({ state: 'published' })}>
					{m.social_by_hand()}
				</Button>
				<Button variant="ghost" disabled={busy} onclick={() => answer({ state: 'skipped' })}>
					{m.social_skip()}
				</Button>
			{/if}
		{/if}
	</div>
</div>
