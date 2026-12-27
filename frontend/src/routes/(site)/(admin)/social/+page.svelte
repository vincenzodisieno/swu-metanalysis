<script lang="ts">
	import Send from '@lucide/svelte/icons/send';
	import { m } from '$lib/paraglide/messages';
	import { contentsOf, dayName, waitingOn, type SocialDay } from '$lib/social';
	import { createSocialPage } from '$lib/social-page.svelte';
	import { toastState } from '$lib/toast.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import DatePicker from '$lib/components/common/DatePicker.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import AccountSection from '$lib/components/social/AccountSection.svelte';
	import DiscordSection from '$lib/components/social/DiscordSection.svelte';
	import DayStrip from '$lib/components/social/DayStrip.svelte';
	import PostCard from '$lib/components/social/PostCard.svelte';
	import StoryStrip from '$lib/components/social/StoryStrip.svelte';

	const TODAY = new Date().toISOString().slice(0, 10);

	const social = createSocialPage();
	let picked = $state('');
	let confirming = $state(false);

	const written = $derived(social.page?.days ?? []);
	const chosen = $derived(picked || (written[0]?.day ?? TODAY));
	const day = $derived(dayOf(chosen));
	const waiting = $derived(waitingOn(day));
	const isEmpty = $derived(day.posts.length + day.stories.length === 0);
	/** Today is always there to be written, whatever has been written so far. */
	const strip = $derived(
		written.some((one) => one.day === TODAY) ? written : [dayOf(TODAY), ...written]
	);

	function dayOf(date: string): SocialDay {
		return written.find((one) => one.day === date) ?? { day: date, posts: [], stories: [] };
	}

	async function write() {
		const before = day.posts.length + day.stories.length;
		if (!(await social.writeDay(chosen))) return;
		if (day.posts.length + day.stories.length > before) return;
		toastState.add(before > 0 ? m.social_nothing_missing() : m.social_nothing_to_say());
	}

	function publishDay() {
		confirming = false;
		void social.publishDay(chosen);
	}
</script>

<div class="flex flex-col gap-6">
	<PageTitle
		title={m.social_title()}
		help={[
			{ label: m.social_help_week(), note: m.social_help_week_note() },
			{ label: m.social_help_stories(), note: m.social_help_stories_note() },
			{ label: m.social_help_highlights(), note: m.social_help_highlights_note() },
			{ label: m.social_help_hours(), note: m.social_help_hours_note() }
		]}
	/>

	{#if social.failed}
		<StateMessage state="error" />
	{:else if !social.page}
		<Skeleton class="h-96 w-full rounded-lg" />
	{:else}
		<DayStrip days={strip} bind:chosen={() => chosen, (next) => (picked = next)} />

		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="font-display text-xl font-semibold first-letter:uppercase">
				{dayName(chosen, 'long')}
			</h2>
			<div class="flex flex-wrap items-center gap-2">
				<DatePicker clearable={false} bind:value={() => chosen, (next) => (picked = next ?? '')} />
				<Button variant="outline" disabled={social.busy} onclick={write}>
					{isEmpty ? m.social_write() : m.social_write_missing()}
				</Button>
				{#if social.connected && waiting.length > 0}
					<Button disabled={social.busy || social.publishing} onclick={() => (confirming = true)}>
						<Send class="size-4" aria-hidden="true" />
						{m.social_publish_day({ count: waiting.length })}
					</Button>
				{/if}
			</div>
		</div>

		{#if isEmpty}
			<p class="rounded-lg border border-border bg-card p-4 text-muted-foreground">
				{m.social_none()}
			</p>
		{:else}
			<section class="flex flex-col gap-1.5">
				<h3 class="font-display text-lg font-semibold">{m.social_posts()}</h3>
				<div class="divide-y divide-border rounded-lg border border-border bg-card">
					{#each day.posts as post (post.pictures[0])}
						<PostCard {post} {social} />
					{:else}
						<p class="p-4 text-muted-foreground">{m.social_posts_none()}</p>
					{/each}
				</div>
			</section>

			<section class="flex flex-col gap-1.5">
				<h3 class="font-display text-lg font-semibold">{m.social_stories()}</h3>
				<div class="rounded-lg border border-border bg-card">
					{#if day.stories.length > 0}
						<StoryStrip stories={day.stories} {social} />
					{:else}
						<p class="p-4 text-muted-foreground">{m.social_stories_none()}</p>
					{/if}
				</div>
			</section>
		{/if}

		<DiscordSection {social} />
		<AccountSection {social} />
	{/if}
</div>

<ConfirmDialog
	open={confirming}
	title={m.social_publish_day_title()}
	message={m.social_publish_day_text({
		contents: contentsOf(
			waiting.filter((post) => day.posts.includes(post)).length,
			waiting.filter((post) => day.stories.includes(post)).length
		)
	})}
	confirmLabel={m.social_publish_day({ count: waiting.length })}
	onConfirm={publishDay}
	onCancel={() => (confirming = false)}
/>
