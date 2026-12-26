<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Send from '@lucide/svelte/icons/send';
	import { trackJob } from '$lib/jobs.svelte';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import {
		SOCIAL_KIND_LABELS,
		SOCIAL_STATE_BADGES,
		takePictures,
		type SocialPage,
		type SocialPost
	} from '$lib/social';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';

	/** The stories side by side, the newest first, with what can be done to each. */
	let {
		stories,
		connected,
		onchange
	}: {
		stories: SocialPost[];
		connected: boolean;
		onchange: (page: SocialPage) => void;
	} = $props();

	let busy = $state(false);

	async function answer(story: SocialPost, state: 'ready' | 'skipped') {
		busy = true;
		const [result, error] = await api
			.request('social.social.answer', { params: { id: story.id }, body: { state } })
			.safe();
		busy = false;
		if (error) toastState.error(m.common_error_generic());
		else onchange(result.data);
	}

	async function publish(story: SocialPost) {
		busy = true;
		const [result, error] = await api
			.request('social.social.publish', { params: { id: story.id } })
			.safe();
		busy = false;
		if (error) toastState.error(m.common_error_generic());
		else if (result.jobId) trackJob(result.jobId, m.social_publishing());
	}

	async function take(story: SocialPost) {
		busy = true;
		await takePictures(story).catch(() => toastState.error(m.common_error_generic()));
		busy = false;
	}
</script>

<section class="flex flex-col gap-1.5">
	<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">
		{m.social_stories()}
	</h2>
	<ul
		class="scrollbar-visible flex snap-x scroll-px-4 gap-3 overflow-x-auto rounded-lg border border-border bg-card p-4"
	>
		{#each stories as story (story.id)}
			{@const name = story.about ?? SOCIAL_KIND_LABELS[story.kind]()}
			{@const status = SOCIAL_STATE_BADGES[story.state]}
			{@const isOut = story.state === 'published'}
			<li class="flex w-44 shrink-0 snap-start flex-col gap-2">
				<img
					src={story.pictures[0]}
					alt={m.social_story_one({ name })}
					width="1080"
					height="1920"
					loading="lazy"
					class={[
						'aspect-9/16 w-full rounded-md bg-muted object-cover',
						story.state === 'skipped' && 'opacity-40'
					]}
				/>
				<div class="min-w-0">
					<p class="truncate font-medium" title={name}>{name}</p>
					<p class="truncate text-sm text-muted-foreground">
						{SOCIAL_KIND_LABELS[story.kind]()}, {formatDate(story.day)}
					</p>
				</div>
				<div><Badge variant={status.badge}>{status.label()}</Badge></div>
				{#if story.state === 'failed' && story.error}
					<p class="line-clamp-3 text-sm text-destructive" title={story.error}>{story.error}</p>
				{/if}
				<div class="mt-auto flex gap-1">
					{#if connected && !isOut && story.state !== 'skipped'}
						{@render action(m.social_publish(), Send, () => publish(story))}
					{/if}
					{@render action(m.social_download(), Download, () => take(story))}
					{#if story.state === 'skipped'}
						{@render action(m.social_restore(), Eye, () => answer(story, 'ready'))}
					{:else if !isOut}
						{@render action(m.social_skip(), EyeOff, () => answer(story, 'skipped'))}
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

{#snippet action(label: string, Icon: typeof Send, onclick: () => void)}
	<Button variant="outline" size="icon" aria-label={label} title={label} disabled={busy} {onclick}>
		<Icon class="size-4" aria-hidden="true" />
	</Button>
{/snippet}
