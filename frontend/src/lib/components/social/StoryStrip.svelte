<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Download from '@lucide/svelte/icons/download';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Send from '@lucide/svelte/icons/send';
	import { m } from '$lib/paraglide/messages';
	import {
		isWaiting,
		SOCIAL_KIND_LABELS,
		SOCIAL_STATE_BADGES,
		takePictures,
		type SocialPost
	} from '$lib/social';
	import type { SocialPageState } from '$lib/social-page.svelte';
	import { toastState } from '$lib/toast.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';

	/** The stories of a day side by side, in the order they go out. */
	let { stories, social }: { stories: SocialPost[]; social: SocialPageState } = $props();

	let taking = $state(false);
	const busy = $derived(social.busy || taking);

	async function take(story: SocialPost) {
		taking = true;
		await takePictures(story).catch(() => toastState.error(m.common_error_generic()));
		taking = false;
	}
</script>

<ul class="scrollbar-visible flex snap-x scroll-px-4 gap-3 overflow-x-auto p-4">
	{#each stories as story (story.id)}
		{@const kind = SOCIAL_KIND_LABELS[story.kind]()}
		{@const name = story.about ?? kind}
		{@const status = SOCIAL_STATE_BADGES[story.state]}
		<li class="flex w-46 shrink-0 snap-start flex-col gap-2">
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
				<p class="truncate text-sm text-muted-foreground first-letter:uppercase">{kind}</p>
			</div>
			<div class="flex flex-wrap gap-1">
				<Badge variant={status.badge}>{status.label()}</Badge>
				{#if story.discordAt}<Badge variant="outline">{m.social_on_discord()}</Badge>{/if}
			</div>
			{#if story.state === 'failed' && story.error}
				<p class="line-clamp-3 text-sm text-destructive" title={story.error}>{story.error}</p>
			{/if}
			<div class="mt-auto flex gap-1">
				{#if social.connected && isWaiting(story)}
					{@render action(m.social_publish(), Send, () => social.publish(story), social.publishing)}
				{/if}
				{@render action(m.social_download(), Download, () => take(story))}
				{#if isWaiting(story)}
					{@render action(m.social_by_hand(), Check, () =>
						social.answer(story, { state: 'published' })
					)}
					{@render action(m.social_skip(), EyeOff, () =>
						social.answer(story, { state: 'skipped' })
					)}
				{:else if story.state === 'skipped'}
					{@render action(m.social_restore(), Eye, () => social.answer(story, { state: 'ready' }))}
				{/if}
			</div>
		</li>
	{/each}
</ul>

{#snippet action(label: string, Icon: typeof Send, onclick: () => void, held = false)}
	<Button
		variant="outline"
		size="icon"
		aria-label={label}
		title={label}
		disabled={busy || held}
		{onclick}
	>
		<Icon class="size-4" aria-hidden="true" />
	</Button>
{/snippet}
