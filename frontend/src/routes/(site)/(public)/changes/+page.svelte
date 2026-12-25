<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { formatChangeLabel } from '$lib/format-changes';
	import { m } from '$lib/paraglide/messages';
	import { cardArtState, type CardType } from '$lib/cards.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import ShareShift from '$lib/components/meta/ShareShift.svelte';
	import { formatDate } from '$lib/utils';
	import type { PageProps } from './$types';
	import type { Announcement } from './+page.server';

	/**
	 * The format's own history, and what one entry in it did.
	 *
	 * Which announcement is being read lives in the address, so that a before-and-after can
	 * be sent to somebody - which is most of what this page is for.
	 */
	let { data }: PageProps = $props();

	$effect(() => {
		cardArtState.load();
	});

	/** What happened that day in a word or two: "Bandita", or both where a day did both. */
	const kindsOf = (entry: Announcement) =>
		[...new Set(entry.cards.map((card) => formatChangeLabel(card.kind)))].join(', ');

	const isChosen = (chosen: Announcement | null, entry: Announcement) =>
		chosen?.effectiveOn === entry.effectiveOn && chosen?.format === entry.format;

	function chooseHref(entry: Announcement): string {
		const next = new URL(page.url);
		next.searchParams.set('on', entry.effectiveOn);
		next.searchParams.set('format', entry.format);
		return `${next.pathname}${next.search}`;
	}

	/** Replaces the address instead of adding to it, and leaves a modified click to the browser. */
	function choose(event: MouseEvent, entry: Announcement) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
			return;
		}
		event.preventDefault();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this page's own address with two search params changed
		goto(chooseHref(entry), { replaceState: true, noScroll: true, keepFocus: true });
	}

	/** The key the art index is built on: "Name, Subtitle". See $shared/cards. */
	const fullName = (card: { name: string; subtitle: string | null }) =>
		card.subtitle ? `${card.name}, ${card.subtitle}` : card.name;
</script>

{#snippet announcementRow(entry: Announcement, chosen: boolean)}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- chooseHref rewrites this page's own address, locale prefix and all; see choose() -->
	<a
		href={chooseHref(entry)}
		onclick={(event) => choose(event, entry)}
		class="flex flex-col gap-0.5 px-3 py-2 {chosen ? 'bg-secondary' : 'hover:bg-accent/40'}"
		aria-current={chosen ? 'true' : undefined}
	>
		<span class="flex items-baseline justify-between gap-2">
			<span class="font-medium tabular-nums">{formatDate(entry.effectiveOn)}</span>
			<span class="text-xs text-muted-foreground">{entry.format} · {kindsOf(entry)}</span>
		</span>
		<span class="line-clamp-2 text-xs text-muted-foreground">
			{entry.cards.map((card) => card.name).join(', ')}
		</span>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<!-- Asked for by the printing the change resolved to: four leaders are called Boba Fett
	 and an announcement names only one of them. -->
{#snippet changedCard(card: Announcement['cards'][number])}
	{@const name = card.card ? fullName(card.card) : card.name}
	{@const type = (card.card?.type ?? undefined) as CardType | undefined}
	<li class="flex min-w-0 items-center gap-2.5">
		<CardImage {name} {type} shape="strip" class="h-10 w-16 shrink-0" />
		<span class="flex min-w-0 flex-col leading-tight">
			<CardName {name} {type} class="max-w-48">{card.name}</CardName>
			<span class="truncate text-xs text-muted-foreground">
				{formatChangeLabel(card.kind)}{card.card?.subtitle ? ` · ${card.card.subtitle}` : ''}
			</span>
		</span>
	</li>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.changes_title()}
		help={[{ label: m.changes_impact(), note: m.changes_impact_hint(), topic: 'rules' }]}
	/>

	<!-- One await around the whole body: the chronology, which announcement is being read and
		 what it did are one answer, settled in that order. -->
	{#await data.view}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
			<Skeleton class="h-96 w-full" />
			<Skeleton class="h-96 w-full" />
		</div>
	{:then view}
		{#if view.announcements.length === 0}
			<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
				{m.changes_empty()}
			</p>
		{:else}
			<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
				<section class="flex min-w-0 flex-col gap-2">
					<h2 class="font-display text-lg font-semibold">{m.changes_history()}</h2>
					<ul
						class="scrollbar-visible max-h-60 divide-y divide-border/60 overflow-y-auto rounded-lg border border-border bg-card lg:max-h-[36rem]"
					>
						{#each view.announcements as entry (entry.format + entry.effectiveOn)}
							<li>{@render announcementRow(entry, isChosen(view.chosen, entry))}</li>
						{/each}
					</ul>
				</section>

				{#if view.chosen}
					<section class="flex min-w-0 flex-col gap-4">
						<div class="flex flex-col gap-3">
							<h2 class="font-display text-lg font-semibold">
								{m.changes_of({ date: formatDate(view.chosen.effectiveOn) })}
								<span class="font-sans text-sm font-normal text-muted-foreground">
									{view.chosen.format}
								</span>
							</h2>
							<ul class="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
								{#each view.chosen.cards as card (card.name + card.kind)}
									{@render changedCard(card)}
								{/each}
							</ul>
						</div>

						{#if view.impact}
							{@const { before, after } = view.impact}
							<div class="flex flex-col gap-2">
								<div>
									<h2 class="font-display text-lg font-semibold">{m.changes_impact()}</h2>
									<!-- The two stretches the change separates: the only windows in which the
										 legal pool did not move. -->
									<p class="text-sm text-muted-foreground tabular-nums">
										{m.changes_windows({
											before: `${formatDate(before.from)} – ${formatDate(before.to)}`,
											after: `${formatDate(after.from)} – ${after.open ? m.changes_today() : formatDate(after.to)}`
										})}
									</p>
								</div>
								<ShareShift
									decks={view.impact.archetypes.map((row) => ({
										leader: row.leader,
										base: row.base,
										aspect: row.aspect,
										before: row.beforePercentage,
										after: row.afterPercentage,
										delta: row.delta
									}))}
									beforeLabel={m.compare_left()}
									afterLabel={m.compare_right()}
								/>
							</div>
						{:else}
							<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
								{m.changes_no_impact()}
							</p>
						{/if}
					</section>
				{/if}
			</div>
		{/if}
	{/await}
</div>
