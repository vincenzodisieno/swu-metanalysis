<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot, aspectText } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { niceDomain, topPercent } from '$lib/chart';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import LineChart from '$lib/components/common/LineChart.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.deck_trend']['types']['response']['data'];
	type Deck = Report['decks'][number];

	/**
	 * Enough archetypes to show the shape of the format without turning the grid
	 * into a wall - past a dozen plots nobody compares the twelfth to the first.
	 */
	const DECK_LIMIT = 12;

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters());

	let bucket = $state<'week' | 'month'>('week');
	let metric = $state<'share' | 'win'>('share');
	let view = $state<'chart' | 'table'>('chart');
	let hovered = $state<{ deck: string; index: number } | null>(null);

	const metricTabs = $derived([
		{ id: 'share', label: m.trend_metric_share() },
		{ id: 'win', label: m.trend_metric_win() }
	]);
	const bucketTabs = $derived([
		{ id: 'week', label: m.trend_bucket_week() },
		{ id: 'month', label: m.trend_bucket_month() }
	]);
	const viewTabs = $derived([
		{ id: 'chart', label: m.trend_view_chart() },
		{ id: 'table', label: m.trend_view_table() }
	]);

	const deckKey = (deck: Deck) => `${deck.leader}||${deck.base}`;

	function seriesOf(deck: Deck): (number | null)[] {
		return deck.points.map((point) =>
			metric === 'share' ? point.metaPercentage : point.winPercentage
		);
	}

	/**
	 * One domain across every plot, so a steep line means a big move rather than
	 * a small move on a tight axis. Per-chart scaling is the fastest way to make
	 * small multiples lie.
	 */
	const domain = $derived.by((): [number, number] => {
		const values = (report?.decks ?? []).flatMap((deck) =>
			seriesOf(deck).filter((value): value is number => value !== null)
		);
		return metric === 'share' ? niceDomain([0, ...values]) : niceDomain(values, [50]);
	});

	const format = (value: number) => `${value.toFixed(1)}%`;

	/**
	 * The ends of the scale, plus the even-50% rule on a win-rate plot - without
	 * a tick on it the reader has no way to tell that rule from a gridline, and
	 * "is this deck above even" is the whole question.
	 */
	const axisTicks = $derived(
		metric === 'win' && domain[0] < 50 && domain[1] > 50
			? [domain[1], 50, domain[0]]
			: [domain[1], domain[0]]
	);

	/** Periods are dense and the labels collide, so only the ends are drawn. */
	function periodLabel(iso: string): string {
		const date = new Date(iso);
		if (Number.isNaN(date.getTime())) return iso;
		return bucket === 'month'
			? date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
			: date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
	}

	function latest(deck: Deck): number | null {
		const values = seriesOf(deck).filter((value): value is number => value !== null);
		return values.at(-1) ?? null;
	}

	/**
	 * Against the previous period that had data, not the previous slot: a deck
	 * absent last week has not "fallen to zero and recovered", it was absent.
	 */
	function delta(deck: Deck): number | null {
		const values = seriesOf(deck).filter((value): value is number => value !== null);
		if (values.length < 2) return null;
		return values[values.length - 1] - values[values.length - 2];
	}

	function deltaLabel(deck: Deck): string {
		const change = delta(deck);
		if (change === null) return m.trend_delta_new();
		const size = format(Math.abs(change));
		if (Math.abs(change) < 0.05) return m.trend_delta_flat();
		return change > 0 ? m.trend_delta_up({ delta: size }) : m.trend_delta_down({ delta: size });
	}

	function deltaClass(deck: Deck): string {
		const change = delta(deck);
		if (change === null || Math.abs(change) < 0.05) return 'text-muted-foreground';
		return change > 0 ? 'text-success' : 'text-destructive';
	}

	function hoveredPoint(deck: Deck) {
		if (!hovered || hovered.deck !== deckKey(deck)) return null;
		return deck.points[hovered.index] ?? null;
	}

	async function load(q: string) {
		loading = true;
		loadError = false;
		const [result, error] = await api
			.request('meta.meta.deck_trend', { query: { q, bucket, limit: DECK_LIMIT } })
			.safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		report = result.data;
	}

	$effect(() => {
		cardArtState.load();
		// Held until the default scope is in place, so the grid is never drawn
		// once over every set and then again over one.
		if (!ready) return;
		load(query.param);
	});
</script>

<div class="flex flex-col gap-6">
	<div class="flex flex-col gap-1">
		<a
			href={resolve('/meta')}
			class="inline-flex w-fit items-center gap-1 text-sm text-primary hover:underline"
		>
			<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
			{m.trend_back()}
		</a>
		<PageTitle title={m.trend_title()} subtitle={m.trend_subtitle()} />
	</div>

	<!-- One filter row above everything it scopes, rather than a control inside
		 each card: every plot has to be showing the same slice for the grid to be
		 a comparison at all. -->
	<FilterBar {filters} {query} />

	<!-- Each strip is labelled: three unlabelled tab strips in a row read as one
		 strip of six tabs, and on a phone they wrap into something worse. -->
	<div class="flex flex-wrap items-end gap-x-8 gap-y-4">
		<div class="flex min-w-0 flex-col gap-1">
			<span class="text-xs font-medium text-muted-foreground">{m.trend_group_metric()}</span>
			<Tabs tabs={metricTabs} active={metric} onChange={(id) => (metric = id as typeof metric)} />
		</div>
		<div class="flex min-w-0 flex-col gap-1">
			<span class="text-xs font-medium text-muted-foreground">{m.trend_group_period()}</span>
			<Tabs tabs={bucketTabs} active={bucket} onChange={(id) => (bucket = id as typeof bucket)} />
		</div>
		<div class="flex min-w-0 flex-col gap-1">
			<span class="text-xs font-medium text-muted-foreground">{m.trend_group_view()}</span>
			<Tabs tabs={viewTabs} active={view} onChange={(id) => (view = id as typeof view)} />
		</div>
	</div>

	<p class="text-sm text-muted-foreground">
		{metric === 'share' ? m.trend_hint_share() : m.trend_hint_win()}
	</p>

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if loading && !report}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else if report && (report.decks.length === 0 || report.buckets.length === 0)}
		<p class="text-sm text-muted-foreground">{m.trend_empty()}</p>
	{:else if report}
		{#if report.buckets.length < 2}
			<p class="text-sm text-muted-foreground">{m.trend_single_period()}</p>
		{/if}

		<!-- Held at reduced opacity while refetching rather than replaced by a
			 skeleton: the grid keeps its height and nothing jumps. -->
		<div class={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
			{#if view === 'chart'}
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{#each report.decks as deck (deckKey(deck))}
						{@const point = hoveredPoint(deck)}
						{@const value = latest(deck)}
						<Card>
							<div class="flex flex-col gap-3">
								<div class="flex min-w-0 items-center gap-2">
									<CardImage name={deck.leader} type="Leader" class="h-11 w-16 shrink-0 bg-muted" />
									<div class="flex min-w-0 flex-col">
										<span class="truncate text-sm font-semibold" title={deck.leader}>
											{deck.leader}
										</span>
										<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
											<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
											<span class="truncate">{deck.base}</span>
										</span>
									</div>
								</div>

								<!-- Proportional figures, not tabular: these are standalone values,
									 and equal-width digits make them look loose at this size. -->
								<div class="flex items-baseline gap-2">
									<span class="text-2xl font-semibold">
										{value === null ? '—' : format(value)}
									</span>
									<span class="min-w-0 truncate text-xs {deltaClass(deck)}">
										{deltaLabel(deck)}
									</span>
								</div>

								<!-- The axis is HTML beside the SVG, not text inside it: the chart
									 scales to its column, and text in a scaled viewBox would render
									 at a different size in every breakpoint. -->
								<div class="relative pl-9">
									{#each axisTicks as tick (tick)}
										<span
											class="absolute left-0 -translate-y-1/2 text-[10px] tabular-nums {tick ===
												50 && metric === 'win'
												? 'font-medium text-foreground'
												: 'text-muted-foreground'}"
											style="top: {topPercent(tick, domain)}%"
										>
											{format(tick)}
										</span>
									{/each}
									<LineChart
										values={seriesOf(deck)}
										{domain}
										{format}
										labels={report.buckets.map(periodLabel)}
										colorClass={aspectText(deck.aspect)}
										reference={metric === 'win' ? 50 : null}
										activeIndex={hovered?.deck === deckKey(deck) ? hovered.index : null}
										onhover={(index) =>
											(hovered = index === null ? null : { deck: deckKey(deck), index })}
									/>
								</div>

								<div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
									{#if point}
										<span class="truncate tabular-nums">
											{periodLabel(point.bucket)} ·
											{m.trend_point_detail({
												value:
													metric === 'share'
														? format(point.metaPercentage)
														: point.winPercentage === null
															? '—'
															: format(point.winPercentage),
												matches: point.matches
											})}
										</span>
									{:else}
										<span class="tabular-nums">{periodLabel(report.buckets[0])}</span>
										<span class="tabular-nums">{periodLabel(report.buckets.at(-1)!)}</span>
									{/if}
								</div>
							</div>
						</Card>
					{/each}
				</div>
			{:else}
				<!-- The table twin. Every value the charts encode is readable here as
					 text, so nothing is gated behind hover or behind colour. -->
				<div class="overflow-x-auto rounded-lg border border-border">
					<table class="w-full text-sm">
						<thead class="bg-muted/50">
							<tr>
								<th
									class="sticky left-0 z-10 bg-muted/50 px-3 py-2 text-left font-medium whitespace-nowrap"
								>
									{m.trend_column_deck()}
								</th>
								{#each report.buckets as period (period)}
									<th class="px-3 py-2 text-right font-medium whitespace-nowrap">
										{periodLabel(period)}
									</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each report.decks as deck (deckKey(deck))}
								<tr class="border-t border-border">
									<th
										class="sticky left-0 z-10 max-w-64 bg-card px-3 py-2 text-left font-normal"
										title="{deck.leader} · {deck.base}"
									>
										<!-- The base is spelled out, not left to the dot: one leader can
											 appear twice under different bases, and those two rows would
											 otherwise be told apart by colour alone. -->
										<span class="flex min-w-0 items-center gap-1.5">
											<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
											<span class="truncate">{deck.leader}</span>
											<span class="shrink-0 text-xs text-muted-foreground">{deck.base}</span>
										</span>
									</th>
									{#each seriesOf(deck) as value, index (report.buckets[index])}
										<td class="px-3 py-2 text-right tabular-nums">
											{value === null ? '—' : format(value)}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</div>
	{/if}
</div>
