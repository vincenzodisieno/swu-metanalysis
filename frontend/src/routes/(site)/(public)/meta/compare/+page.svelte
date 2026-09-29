<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import { deckFilters, facetsState, DEFAULT_FORMAT } from '$lib/facets.svelte';
	import { createListQuery } from '$lib/list-query.svelte';
	import { decodeListQuery } from '$shared/list_query';
	import {
		DEFAULT_META_DIMENSION,
		isMetaDimension,
		META_DIMENSIONS,
		type MetaDimension
	} from '$shared/meta';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.compare']['types']['response']['data'];
	type Row = Report['decks'][number];

	/**
	 * Two scopes, and the gap between them.
	 *
	 * Every other page on this site answers about one slice of the archive. The
	 * question this one exists for cannot be asked of a single slice: what a ban
	 * did, whether a set landed, whether Europe plays the same game as North
	 * America. Both sides are ordinary scopes with an ordinary filter bar, so
	 * nothing new has to be learned to ask a new question.
	 */
	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	const left = createListQuery(decodeListQuery(page.url.searchParams.get('qa')));
	const right = createListQuery(decodeListQuery(page.url.searchParams.get('qb')));

	const leftFilters = $derived(deckFilters(left));
	const rightFilters = $derived(deckFilters(right));

	const dimension = $derived.by(() => {
		const value = page.url.searchParams.get('dimension') ?? '';
		return isMetaDimension(value) ? value : DEFAULT_META_DIMENSION;
	});

	const DIMENSION_LABELS: Record<MetaDimension, () => string> = {
		leaderBase: m.meta_axis_leader_base,
		leader: m.meta_axis_leader,
		base: m.meta_axis_base,
		aspect: m.meta_axis_aspect,
		leaderAspects: m.meta_axis_leader_aspects,
		set: m.meta_axis_set
	};

	const dimensionTabs = $derived(
		META_DIMENSIONS.map((id) => ({ id, label: DIMENSION_LABELS[id]() }))
	);

	function setParam(name: string, value: string | null) {
		const url = new URL(window.location.href);
		if (value === null || value === '') url.searchParams.delete(name);
		else url.searchParams.set(name, value);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with one search param changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	/**
	 * A comparison with nothing in it is not a page, it is a form.
	 *
	 * So the first answer is the one somebody most often wants: the period that
	 * has just opened against the one before it, in the format the site defaults
	 * to. Only when the address says nothing - a link carries both scopes, and
	 * whoever sent it decided what they meant.
	 */
	$effect(() => {
		facetsState.load();
		if (!facetsState.ready) return;
		if (left.filters.length > 0 || right.filters.length > 0) return;

		untrack(() => {
			const format = DEFAULT_FORMAT;
			const set = facetsState.setsFor(format).at(-1)?.value ?? '';
			if (!set) return;

			const periods = facetsState.periodsFor(format, String(set));
			const current = periods.at(-1);

			right.set('format', 'eq', format);
			right.set('set', 'eq', String(set));
			left.set('format', 'eq', format);

			/* Two stretches in which the legal pool did not move, where the set was
			   cut by a ban; otherwise the set before this one, which is the other
			   comparison people ask for. */
			if (current && periods.length > 1) {
				const before = periods.at(-2);
				right.set('date', 'between', [current.from, current.to]);
				if (before) left.set('date', 'between', [before.from, before.to]);
				left.set('set', 'eq', String(set));
			} else {
				const previous = facetsState.setsFor(format).at(-2)?.value;
				left.set('set', 'eq', String(previous ?? set));
			}
		});
	});

	/* Both scopes ride in the address, so a comparison is a link. */
	$effect(() => {
		const qa = left.param;
		if (qa !== (page.url.searchParams.get('qa') ?? '')) setParam('qa', qa);
	});

	$effect(() => {
		const qb = right.param;
		if (qb !== (page.url.searchParams.get('qb') ?? '')) setParam('qb', qb);
	});

	$effect(() => {
		const q = left.param;
		const qb = right.param;
		const axis = dimension;
		cardArtState.load();
		if (left.filters.length === 0 && right.filters.length === 0) return;

		untrack(async () => {
			loading = true;
			const [result, error] = await api
				.request('meta.meta.compare', { query: { q, qb, dimension: axis } })
				.safe();
			loading = false;
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;
		});
	});

	/** How many rows the table holds before the tail is folded away. */
	const ROWS = 30;

	const rows = $derived((report?.decks ?? []).slice(0, ROWS));

	/** The widest move on screen, so the bars use the whole track. */
	const peak = $derived(Math.max(...rows.map((row) => Math.abs(row.deltaShare)), 1));

	const pct = (value: number | null | undefined) =>
		value === null || value === undefined ? '—' : `${value.toFixed(1)}%`;
	const signed = (value: number | null) =>
		value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1)}`;

	function deckHref(row: Row): string | null {
		return row.leader && row.base ? archetypePath(row.leader, row.base) : null;
	}

	function swap() {
		const qa = left.param;
		const qb = right.param;

		const url = new URL(window.location.href);
		url.searchParams.set('qa', qb);
		url.searchParams.set('qb', qa);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with two search params changed
		goto(url, { keepFocus: true, noScroll: true });
		left.replace(decodeListQuery(qb));
		right.replace(decodeListQuery(qa));
	}
</script>

{#snippet deckName(row: Row, imageClass: string)}
	<span class="flex min-w-0 items-center gap-2">
		{#if row.leader}
			<CardImage name={row.leader} type="Leader" class="{imageClass} shrink-0 bg-muted" />
		{/if}
		<span class="flex min-w-0 flex-col leading-tight">
			<span class="truncate text-sm font-medium" title={row.label}>
				{row.leader || row.base}
			</span>
			{#if row.leader && row.base}
				<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"></span>
					<span class="truncate">{row.base}</span>
				</span>
			{/if}
		</span>
	</span>
{/snippet}

<!-- The move drawn from the middle: right of the line is share gained, left of
	 it share lost. A bar growing from zero would make a deck that halved and one
	 that doubled point the same way. -->
{#snippet moveBar(row: Row)}
	<span class="relative block h-2.5 w-full rounded-full bg-muted">
		<span class="absolute inset-y-0 left-1/2 w-px bg-border"></span>
		{#if row.deltaShare >= 0}
			<span
				class="absolute inset-y-0 left-1/2 rounded-r-full bg-success"
				style="width: {(row.deltaShare / peak) * 50}%"
			></span>
		{:else}
			<span
				class="absolute inset-y-0 rounded-l-full bg-destructive"
				style="right: 50%; width: {(-row.deltaShare / peak) * 50}%"
			></span>
		{/if}
	</span>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle
		title={m.compare_title()}
		subtitle={m.compare_subtitle()}
		back={resolve('/meta')}
		backLabel={m.nav_meta_standings()}
	/>

	<!-- items-start: the two bars are not the same height once one side carries a
		 period chip and the other does not. -->
	<div class="grid items-start gap-4 lg:grid-cols-2">
		<Card class="min-w-0">
			{#snippet header()}
				<h2 class="text-sm font-medium">{m.compare_left()}</h2>
			{/snippet}
			<FilterBar filters={leftFilters} query={left} />
			<p class="mt-2 text-xs text-muted-foreground tabular-nums">
				{report ? m.compare_entries({ entries: report.leftEntries }) : ''}
			</p>
		</Card>

		<Card class="min-w-0">
			{#snippet header()}
				<h2 class="text-sm font-medium">{m.compare_right()}</h2>
			{/snippet}
			<FilterBar filters={rightFilters} query={right} />
			<p class="mt-2 text-xs text-muted-foreground tabular-nums">
				{report ? m.compare_entries({ entries: report.rightEntries }) : ''}
			</p>
		</Card>
	</div>

	<div class="flex flex-wrap items-end justify-between gap-3">
		<div class="flex min-w-0 flex-col gap-1">
			<span class="text-xs text-muted-foreground">{m.meta_axis_label()}</span>
			<Tabs
				tabs={dimensionTabs}
				active={dimension}
				onChange={(id) => setParam('dimension', id === DEFAULT_META_DIMENSION ? null : id)}
			/>
		</div>
		<Button variant="outline" size="sm" onclick={swap}>
			{#snippet leadingIcon()}
				<ArrowLeftRight class="size-4" aria-hidden="true" />
			{/snippet}
			{m.compare_swap()}
		</Button>
	</div>

	<MethodLinks
		topics={[
			{ topic: 'share', label: m.meta_share() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<p class="text-xs text-muted-foreground">{m.compare_hint()}</p>

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if loading && report === null}
		<div class="flex flex-col gap-2">
			{#each { length: 8 }, row (row)}
				<Skeleton class="h-12 w-full" rounded="md" />
			{/each}
		</div>
	{:else if rows.length === 0}
		<Card><p class="text-sm text-muted-foreground">{m.common_no_results()}</p></Card>
	{:else}
		<ul class="flex flex-col divide-y divide-border/60">
			{#each rows as row (row.label)}
				{@const href = deckHref(row)}
				<li class="py-2">
					<svelte:element
						this={href ? 'a' : 'div'}
						{href}
						class="flex min-w-0 flex-col gap-2 {href ? 'hover:underline' : ''}"
					>
						<span class="flex min-w-0 items-center justify-between gap-3">
							{@render deckName(row, 'h-10 w-15')}
							<span class="flex shrink-0 items-baseline gap-3 text-sm tabular-nums">
								<span class="text-muted-foreground">{pct(row.left?.share)}</span>
								<span aria-hidden="true" class="text-muted-foreground">→</span>
								<span class="font-medium">{pct(row.right?.share)}</span>
								<span
									class="w-14 text-right font-semibold {row.deltaShare > 0
										? 'text-success'
										: row.deltaShare < 0
											? 'text-destructive'
											: 'text-muted-foreground'}"
								>
									{signed(row.deltaShare)}
								</span>
							</span>
						</span>

						<span class="flex min-w-0 items-center gap-3">
							{@render moveBar(row)}
							<!-- The win rates, where both sides played it: a deck that moved
								 because it got better and one that moved because everybody
								 copied it look the same in the share alone. -->
							<span
								class="hidden w-44 shrink-0 text-right text-xs text-muted-foreground tabular-nums sm:block"
							>
								{m.compare_win_detail({
									left: pct(row.left?.winPercentage),
									right: pct(row.right?.winPercentage),
									delta: signed(row.deltaWin)
								})}
							</span>
						</span>
					</svelte:element>
				</li>
			{/each}
		</ul>

		{#if (report?.decks.length ?? 0) > ROWS}
			<p class="text-xs text-muted-foreground">
				{m.compare_more({ count: (report?.decks.length ?? 0) - ROWS })}
			</p>
		{/if}
	{/if}
</div>
