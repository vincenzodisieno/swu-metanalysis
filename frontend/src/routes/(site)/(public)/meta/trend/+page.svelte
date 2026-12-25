<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatCount } from '$lib/utils';
	import { archetypePath, slug } from '$lib/archetype';
	import { dayMonth, localDate } from '$lib/chart';
	import { getLocale } from '$lib/paraglide/runtime';
	import { comparedWeeks, recentReading } from '$lib/movers';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { seriesOf, type TrendDeck, type TrendPoint, type TrendReport } from '$lib/trend';
	import Button from '$lib/components/common/Button.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import DeckPicker from '$lib/components/common/DeckPicker.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Sparkline from '$lib/components/common/Sparkline.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import TrendLines, { type TrendLine } from '$lib/components/meta/TrendLines.svelte';
	import { decimal, percent, signed } from '$lib/figures';
	type Metric = 'share' | 'win' | 'lift' | 'decks';
	type Sort = 'relevance' | 'now' | 'change';

	/**
	 * One chart for the decks being compared, and under it every deck of the scope with its
	 * own line in small: the list is where one is found, the chart is where it is read.
	 */
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);
	const filters = $derived(deckFilters(query));

	const METRICS: Record<
		Metric,
		{
			label: string;
			read: (point: TrendPoint) => number | null;
			format: (value: number) => string;
			/** A change is a distance between two readings: points, never a percentage. */
			changeDigits: number;
		}
	> = {
		share: {
			label: m.meta_share(),
			read: (point) => point.metaPercentage,
			format: percent,
			changeDigits: 1
		},
		win: {
			label: m.trend_metric_win(),
			read: (point) => point.winPercentage,
			format: percent,
			changeDigits: 1
		},
		lift: {
			label: m.meta_conversion(),
			read: (point) => point.conversionLift,
			format: (value) => m.meta_conversion_lift({ lift: decimal(value, 2) }),
			changeDigits: 2
		},
		decks: {
			label: m.trend_metric_decks(),
			read: (point) => point.decks,
			format: (value) => formatCount(Math.round(value)),
			changeDigits: 0
		}
	};
	const REFERENCE: Partial<Record<Metric, number>> = { win: 50, lift: 1 };

	const param = (name: string) => page.url.searchParams.get(name);

	let metric = $state<Metric>(
		untrack(() =>
			param('metric') && param('metric')! in METRICS ? (param('metric') as Metric) : 'share'
		)
	);
	/** Null until the reader touches the selection: the first ones of the ranking until then. */
	let picked = $state.raw<string[] | null>(untrack(() => param('decks')?.split(',') ?? null));
	let sort = $state<Sort>('relevance');
	let pointedRow = $state<string | null>(null);

	let report = $state.raw<TrendReport | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	$effect(() => {
		if (!ready) return;
		const q = query.param;
		untrack(() => load(q));
	});

	async function load(q: string) {
		loading = true;
		const [result, error] = await api.request('meta.meta.deck_trend', { query: { q } }).safe();
		if (q !== query.param) return;
		loading = false;
		loadError = Boolean(error);
		if (!error) report = result.data;
	}

	$effect(() => {
		const wanted = { metric: metric === 'share' ? '' : metric, decks: picked?.join(',') ?? '' };
		untrack(() => writeParams(wanted));
	});

	function writeParams(values: Record<string, string>) {
		const url = new URL(window.location.href);
		for (const [name, value] of Object.entries(values)) {
			if (value) url.searchParams.set(name, value);
			else url.searchParams.delete(name);
		}
		if (url.href === window.location.href) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with its search params changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	const idOf = (deck: { leader: string; base: string }) =>
		`${slug(deck.leader)}--${slug(deck.base)}`;

	/** What fits on one plot before it stops being a comparison. */
	const MAX_LINES = 8;
	const STARTING_LINES = 6;

	const drawn = $derived(picked ?? (report?.decks ?? []).slice(0, STARTING_LINES).map(idOf));
	const full = $derived(drawn.length >= MAX_LINES);

	function toggle(id: string) {
		if (drawn.includes(id)) picked = drawn.filter((entry) => entry !== id);
		else if (!full) picked = [...drawn, id];
	}

	const weeks = $derived(comparedWeeks(report?.buckets.length ?? 0));

	type Row = {
		id: string;
		deck: TrendDeck;
		values: (number | null)[];
		now: number | null;
		change: number | null;
	};

	const rows = $derived((report?.decks ?? []).map(readRow));

	function readRow(deck: TrendDeck): Row {
		// A week without the deck is no reading of its rates, but it is zero lists.
		const absent = metric === 'decks' ? 0 : null;
		const values = seriesOf(deck, report?.buckets ?? [], METRICS[metric].read, absent);
		const { now, before } = recentReading(values, weeks);
		const change = now === null || before === null ? null : now - before;
		return { id: idOf(deck), deck, values, now, change };
	}

	const sorted = $derived.by(() => {
		if (sort === 'relevance') return rows;
		const key = sort;
		return [...rows].sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity));
	});

	const ROWS = 20;
	let shown = $state(ROWS);
	const visible = $derived(sorted.slice(0, shown));

	const lines = $derived.by(() => {
		const chosen: TrendLine[] = [];
		for (const { id, deck, values } of rows) {
			if (!drawn.includes(id)) continue;
			chosen.push({ id, leader: deck.leader, base: deck.base, aspect: deck.aspect, values });
		}
		return chosen;
	});

	/**
	 * A point is a whole week and its label says so: under the Monday alone, a deck played
	 * on the Saturday looked five days old.
	 */
	function periodLabel(iso: string): string {
		const start = localDate(iso);
		if (!start) return iso;
		if (report?.bucket === 'month') {
			return start.toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' });
		}
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- formatted and thrown away; nothing reads it back
		const end = new Date(start);
		end.setDate(end.getDate() + 6);
		return `${dayMonth(start)} – ${dayMonth(end)}`;
	}

	/** Below what the figure is printed to, a move is not a move. */
	const FLAT: Record<Metric, number> = { share: 0.05, win: 0.05, lift: 0.005, decks: 0.5 };
	const changeTone = (change: number | null) => {
		if (change === null || Math.abs(change) < FLAT[metric]) return 'text-muted-foreground';
		return change > 0 ? 'text-success' : 'text-destructive';
	};

	const segments = (Object.keys(METRICS) as Metric[]).map((id) => ({
		id,
		label: METRICS[id].label
	}));
	const SORTS = [
		{ value: 'relevance', label: m.trend_sort_relevance() },
		{ value: 'now', label: m.trend_sort_now() },
		{ value: 'change', label: m.trend_sort_change() }
	];
</script>

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.trend_title()}
		help={[
			{ label: m.trend_help_week(), note: m.trend_order() },
			{ label: m.trend_help_rates(), note: m.trend_hint(), topic: 'win' },
			{ label: m.meta_conversion(), note: m.trend_help_lift() }
		]}
	/>

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={query.param} />
		{/snippet}
	</FilterBar>

	<div class="flex flex-wrap items-center gap-2">
		<Segmented
			label={m.trend_metrics()}
			{segments}
			value={metric}
			onchange={(id) => (metric = id as Metric)}
		/>
		<DeckPicker
			label={m.trend_add_deck()}
			placeholder={full ? m.trend_full({ max: MAX_LINES }) : m.trend_add_deck()}
			q={query.param}
			value={null}
			onchange={(deck) => deck && !drawn.includes(idOf(deck)) && toggle(idOf(deck))}
		/>
		{#if picked}
			<Button variant="ghost" size="sm" onclick={() => (picked = null)}>{m.trend_reset()}</Button>
		{/if}
	</div>

	{#if loadError}
		<StateMessage state="error" />
	{:else if !report}
		<Skeleton class="h-72 w-full sm:h-95" rounded="md" />
	{:else if report.decks.length === 0 || report.buckets.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
			{m.trend_empty()}
		</p>
	{:else}
		<div class="flex flex-col gap-5 {loading ? 'opacity-60 transition-opacity' : ''}">
			{#if report.buckets.length < 2}
				<p class="text-sm text-muted-foreground">{m.trend_single_period()}</p>
			{:else}
				<div class="rounded-lg border border-border bg-card p-3 sm:p-4">
					<TrendLines
						{lines}
						periods={report.buckets}
						{periodLabel}
						format={METRICS[metric].format}
						reference={REFERENCE[metric] ?? null}
						fromZero={metric === 'share' || metric === 'decks'}
						highlighted={pointedRow !== null && drawn.includes(pointedRow) ? pointedRow : null}
						label={m.trend_chart_label({ metric: METRICS[metric].label })}
					/>
				</div>
			{/if}

			<section class="flex flex-col gap-2">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h2 class="font-display text-lg font-semibold">
						{m.trend_all_decks({ count: rows.length })}
					</h2>
					<Select
						label={m.trend_sort()}
						options={SORTS}
						value={sort}
						onchange={(value) => (sort = value as Sort)}
					/>
				</div>
				<div class="overflow-hidden rounded-lg border border-border bg-card">
					<div
						class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
					>
						<span class="flex-1 pl-8">{m.meta_deck()}</span>
						<span class="hidden w-40 sm:block">{m.trend_column_line()}</span>
						<span class="w-14 text-right">{m.trend_column_now()}</span>
						<span class="w-14 text-right">{m.prepare_delta()}</span>
					</div>
					<ul class="divide-y divide-border/60">
						{#each visible as row (row.id)}
							{@const on = drawn.includes(row.id)}
							<li
								class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
								onpointerenter={() => (pointedRow = row.id)}
								onpointerleave={() => (pointedRow = null)}
							>
								<label class="-my-1.5 flex h-11 w-6 shrink-0 cursor-pointer items-center sm:w-5">
									<input
										type="checkbox"
										class="size-4 accent-primary"
										checked={on}
										disabled={!on && full}
										aria-label={m.trend_draw({ deck: `${row.deck.leader} · ${row.deck.base}` })}
										onchange={() => toggle(row.id)}
									/>
								</label>
								<a
									href={archetypePath(row.deck.leader, row.deck.base)}
									class="flex min-w-0 flex-1 hover:underline"
								>
									<DeckName
										leader={row.deck.leader}
										base={row.deck.base}
										aspect={row.deck.aspect}
									/>
								</a>
								<Sparkline
									values={row.values}
									floor={metric === 'win' ? 40 : 0}
									width={160}
									class="hidden w-40 text-muted-foreground sm:block"
								/>
								<span class="w-14 shrink-0 text-right font-semibold tabular-nums">
									{row.now === null ? '—' : METRICS[metric].format(row.now)}
								</span>
								<span
									class="w-14 shrink-0 text-right text-sm tabular-nums {changeTone(row.change)}"
								>
									{signed(row.change, METRICS[metric].changeDigits)}
								</span>
							</li>
						{/each}
					</ul>
				</div>
				<p class="text-sm text-muted-foreground">{m.trend_change_note({ weeks })}</p>
				{#if shown < sorted.length}
					<div>
						<Button variant="outline" size="sm" onclick={() => (shown += ROWS * 2)}>
							{m.trend_show_more()}
						</Button>
					</div>
				{/if}
			</section>
		</div>
	{/if}
</div>
