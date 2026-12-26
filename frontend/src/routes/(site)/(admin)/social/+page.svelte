<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { postName, SOCIAL_STATE_BADGES, type SocialPage } from '$lib/social';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import DatePicker from '$lib/components/common/DatePicker.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import AccountSection from '$lib/components/social/AccountSection.svelte';
	import PostCard from '$lib/components/social/PostCard.svelte';
	import StoryStrip from '$lib/components/social/StoryStrip.svelte';

	let page = $state.raw<SocialPage | null>(null);
	let failed = $state(false);
	let day = $state(new Date().toISOString().slice(0, 10));
	let writing = $state(false);

	const latestDay = $derived(page?.posts[0]?.day);
	const latest = $derived(page?.posts.filter((post) => post.day === latestDay) ?? []);
	const earlier = $derived(page?.posts.filter((post) => post.day !== latestDay) ?? []);

	$effect(() => {
		api
			.request('social.social.index', {})
			.safe()
			.then(([result, error]) => {
				failed = Boolean(error);
				if (!error) page = result.data;
			});
	});

	async function write() {
		writing = true;
		const [result, error] = await api.request('social.social.rewrite', { body: { day } }).safe();
		writing = false;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}
		page = result.data;
		if (!page.posts.some((post) => post.day === day)) toastState.error(m.social_nothing_to_say());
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

	{#if failed}
		<StateMessage state="error" />
	{:else if !page}
		<Skeleton class="h-96 w-full rounded-lg" />
	{:else}
		<section class="flex flex-col gap-1.5">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">
					{m.social_latest()}
				</h2>
				<div class="flex flex-wrap items-center gap-2">
					<DatePicker bind:value={day} />
					<Button variant="outline" disabled={writing || !day} onclick={write}>
						{m.social_write()}
					</Button>
				</div>
			</div>
			<div class="divide-y divide-border rounded-lg border border-border bg-card">
				{#each latest as post (post.pictures[0])}
					<PostCard
						titled
						{post}
						connected={page.account !== null}
						onchange={(next) => (page = next)}
					/>
				{:else}
					<p class="p-4 text-muted-foreground">{m.social_none()}</p>
				{/each}
			</div>
		</section>

		{#if page.stories.length > 0}
			<StoryStrip
				stories={page.stories}
				connected={page.account !== null}
				onchange={(next) => (page = next)}
			/>
		{/if}

		<AccountSection account={page.account} onchange={(next) => (page = next)} />

		{#if earlier.length > 0}
			<section class="flex flex-col gap-1.5">
				<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">
					{m.social_earlier()}
				</h2>
				<ul class="divide-y divide-border/60 rounded-lg border border-border bg-card">
					{#each earlier as post (post.pictures[0])}
						<li>
							<details class="group">
								<summary
									class="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 p-4 hover:bg-accent"
								>
									<ChevronDown
										class="size-4 shrink-0 transition-transform group-open:rotate-180"
										aria-hidden="true"
									/>
									<span class="tabular-nums">{formatDate(post.day)}</span>
									<span class="font-medium">{postName(post)}</span>
									<Badge variant={SOCIAL_STATE_BADGES[post.state].badge}>
										{SOCIAL_STATE_BADGES[post.state].label()}
									</Badge>
								</summary>
								<PostCard
									{post}
									connected={page.account !== null}
									onchange={(next) => (page = next)}
								/>
							</details>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>
