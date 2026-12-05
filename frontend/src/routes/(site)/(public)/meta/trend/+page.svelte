<script lang="ts">
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { getLocale } from '$lib/paraglide/runtime';
	import { aspectDot, aspectText } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { dayMonth, localDate, topPercent, trimmedDomain } from '$lib/chart';
	import { deckLabel } from '$lib/utils';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import LineChart from '$lib/components/common/LineChart.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { createReveal } from '$lib/viewport.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.deck_trend']['types']['response']['data'];
	type Deck = Report['decks'][number];
	type Metric = 'share' | 'win' | 'conversion' | 'decks';

	/**
	 * The metrics a reader can plot, and the two that are drawn unless they say
	 * otherwise.
	 *
	 * Share and win rate are the pair the page was built for: how big and how
	 * good, which is the whole question. The other two answer follow-ups - "does
	 * it convert" and "how many people are actually bringing it" - and start off
	 * because four plots per deck is a wall.
	 */
	const METRICS: { id: Metric; label: () => string }[] = [
		{ id: 'share', label: m.trend_metric_share },
		{ id: 'win', label: m.trend_metric_win },
		{ id: 'conversion', label: m.meta_conversion },
		{ id: 'decks', label: m.trend_metric_decks }
	];

	let chosen = $state<Metric[]>(['share', 'win']);

	// Never none: an empty selection is a page of headings with nothing under
	// them, which reads as broken rather than as chosen.
	function toggleMetric(metric: Metric) {
		const next = chosen.includes(metric)
			? chosen.filter((entry) => entry !== metric)
			: [...chosen, metric];
		if (next.length > 0)
			chosen = METRICS.map((entry) => entry.id).filter((id) => next.includes(id));
	}

	/** How many more plots each scroll to the bottom reveals. */
	const PAGE_SIZE = 12;

	/**
	 * The meta-share axis always reaches this, whatever the data does.
	 *
	 * The same 15% the meta table's bar is full at, so a plot here and a bar
	 * there mean the same height. Before, the top
	 * of the axis was whatever the 98th percentile happened to be, which moved
	 * every time the field did - two visits a week apart drew the same deck at
	 * two different heights - and clipped the dominant archetype, the one plot
	 * nobody wants cut off. A deck above 15% still extends the axis rather than
	 * being clipped at it.
	 */
	const META_SHARE_CEILING = 15;

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let hovered = $state<{ deck: string; index: number; metric: Metric } | null>(null);

	const reveal = createReveal(PAGE_SIZE);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));

	const deckKey = (deck: Deck) => `${deck.leader}||${deck.base}`;

	/** Wherever an archetype is named, it is a way into the page that ranks it. */
	function deckHref(deck: Deck): string {
		return archetypePath(deck.leader, deck.base);
	}

	/**
	 * The win-rate axis always spans at least this much.
	 *
	 * Read as a pair: a chart whose axis moves with the data makes every week
	 * look dramatic, and one clipped at the top hides the only decks worth
	 * looking at. Fifty stays visible either way, because even is the line every
	 * reading is against.
	 */
	const WIN_FLOOR = 47;
	const WIN_CEILING = 60;

	/**
	 * The same pair for the cut lift, around its own even line at 1x. A week's
	 * lift is shrunk hard and sits within a few hundredths of one, so an axis
	 * from zero drew every deck as one flat line along the top.
	 */
	const LIFT_FLOOR = 0.8;
	const LIFT_CEILING = 1.4;

	function seriesOf(deck: Deck, metric: Metric): (number | null)[] {
		return deck.points.map((point) => {
			if (metric === 'share') return point.metaPercentage;
			if (metric === 'win') return point.winPercentage;
			if (metric === 'conversion') return point.conversionLift;
			// A count, not a rate: absent is genuinely zero decks that week, and
			// drawing it as a gap would hide the week the deck disappeared.
			return point.decks;
		});
	}

	/**
	 * One domain per metric across every plot, so a steep line means a big move
	 * rather than a small move on a tight axis. Per-chart scaling is the fastest
	 * way to make small multiples lie.
	 *
	 * Computed over all decks, not just the revealed ones: otherwise scrolling
	 * would rescale every chart above as new decks arrived.
	 *
	 * On win rate only the bottom tail is trimmed. Decks cluster within a few
	 * points of even, so a symmetric trim collapsed the axis to about 47-52 and
	 * clipped the thing anyone opens this page for: the deck actually winning at
	 * sixty. The floor still comes from the data, the ceiling is guaranteed.
	 * The cut lift clusters around one the same way and is trimmed alike.
	 *
	 * Meta share keeps its floor at zero - a share is read against nothing, not
	 * against the quietest deck in the grid - and is barely trimmed at the top.
	 * Its long tail is the dominant archetype, which is the one thing nobody
	 * wants clipped; the trim is only there to stop a freak week setting the
	 * ceiling for everyone.
	 */
	function domainFor(metric: Metric): [number, number] {
		const values = (report?.decks ?? []).flatMap((deck) =>
			seriesOf(deck, metric).filter((value): value is number => value !== null)
		);
		if (metric === 'share') return trimmedDomain(values, 0, 0.98, [0, META_SHARE_CEILING]);
		if (metric === 'win') return trimmedDomain(values, 0.1, 0.995, [WIN_FLOOR, WIN_CEILING]);
		if (metric === 'conversion') {
			return trimmedDomain(values, 0.1, 0.995, [LIFT_FLOOR, LIFT_CEILING]);
		}
		// A count starts at zero, and trimming its floor would draw a week with few
		// decks as if it sat just below the others. Only zero is guaranteed - a
		// ceiling written here would be a cap on a count.
		return trimmedDomain(values, 0, 0.98, [0]);
	}

	const domains = $derived(
		Object.fromEntries(METRICS.map((entry) => [entry.id, domainFor(entry.id)])) as Record<
			Metric,
			[number, number]
		>
	);
	const domainOf = (metric: Metric) => domains[metric];

	const format = (value: number) => `${value.toFixed(1)}%`;
	const formatLift = (value: number) => m.meta_conversion_lift({ lift: value.toFixed(2) });
	const formatCount = (value: number) => String(Math.round(value));

	/** A count is a count and a lift a multiple; only the two rates carry a percent sign. */
	function formatOf(metric: Metric): (value: number) => string {
		if (metric === 'decks') return formatCount;
		if (metric === 'conversion') return formatLift;
		return format;
	}

	/** The line a reading is judged against: even on a win rate, as expected on a lift. */
	function referenceOf(metric: Metric): number | null {
		if (metric === 'win') return 50;
		if (metric === 'conversion') return 1;
		return null;
	}

	/**
	 * The ends of the scale, plus the reference rule - without a tick on it the
	 * reader has no way to tell that rule from a gridline, and "is this deck
	 * above even" is the whole question.
	 */
	function axisTicks(metric: Metric): number[] {
		const [low, high] = domainOf(metric);
		const reference = referenceOf(metric);
		if (reference === null || low >= reference || high <= reference) return [high, low];
		return [high, reference, low];
	}

	/** The short form, for an axis tick, where there is room for one date. */
	function weekLabel(iso: string): string {
		const date = localDate(iso);
		return date ? dayMonth(date) : iso;
	}

	/**
	 * A bucket is a period, and the label has to say so.
	 *
	 * The API labels each one with the day it starts on - the Monday of the week -
	 * and printed on its own that date reads as the day the deck was last played.
	 * A deck taken to two events on the Friday and the Saturday reported "03 Aug"
	 * and looked five days stale to anyone who had just seen its decklists. The
	 * span is the fact; the start of it is only where the span begins.
	 */
	function periodLabel(iso: string): string {
		const start = localDate(iso);
		if (!start) return iso;

		if (report?.bucket === 'month') {
			return start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
		}

		/* eslint-disable-next-line svelte/prefer-svelte-reactivity -- formatted and thrown away; nothing reads it back */
		const end = new Date(start);
		end.setDate(end.getDate() + 6);
		/*
		 * formatRange rather than two formatted dates joined by a dash: it is the
		 * only thing that knows where the month goes in the reader's language and
		 * which half of the pair to leave it out of. Building the string by hand
		 * assumed day-then-month and produced "13-Jul 19" for the week of the
		 * 13th - the month wedged between the two days.
		 */
		return new Intl.DateTimeFormat(getLocale(), { day: '2-digit', month: 'short' }).formatRange(
			start,
			end
		);
	}

	/**
	 * The last period the deck actually turned up in, which is the period both
	 * headline figures are read off. Taking each metric's own last reading
	 * instead would pair a share from this week with a win rate from three weeks
	 * ago and present the two as one snapshot.
	 */
	function latestIndex(deck: Deck): number | null {
		for (let index = deck.points.length - 1; index >= 0; index--) {
			if (deck.points[index].metaPercentage !== null) return index;
		}
		return null;
	}

	function latest(deck: Deck, metric: Metric): number | null {
		const index = latestIndex(deck);
		return index === null ? null : seriesOf(deck, metric)[index];
	}

	/**
	 * Against the previous period that had a reading, not the previous slot: a
	 * deck absent last week has not "fallen to zero and recovered", it was
	 * absent.
	 */
	function delta(deck: Deck, metric: Metric): number | null {
		const index = latestIndex(deck);
		if (index === null) return null;

		const values = seriesOf(deck, metric);
		const current = values[index];
		if (current === null) return null;

		for (let before = index - 1; before >= 0; before--) {
			const previous = values[before];
			if (previous !== null) return current - previous;
		}
		return null;
	}

	function deltaLabel(deck: Deck, metric: Metric): string {
		const change = delta(deck, metric);
		if (change === null) return m.trend_delta_new();
		if (Math.abs(change) < 0.05) return m.trend_delta_flat();
		const size = formatOf(metric)(Math.abs(change));
		return change > 0 ? m.trend_delta_up({ delta: size }) : m.trend_delta_down({ delta: size });
	}

	/**
	 * Signed and compact, with the sentence kept on `title`: the long form does
	 * not fit beside a 20px figure in a half-width column, and truncating it hid
	 * the number - the only part that carries information.
	 */
	function deltaText(deck: Deck, metric: Metric): string {
		const change = delta(deck, metric);
		if (change === null) return '—';
		const show = formatOf(metric);
		if (Math.abs(change) < 0.05) return show(0);
		return `${change > 0 ? '+' : '-'}${show(Math.abs(change))}`;
	}

	function deltaClass(deck: Deck, metric: Metric): string {
		const change = delta(deck, metric);
		if (change === null || Math.abs(change) < 0.05) return 'text-muted-foreground';
		return change > 0 ? 'text-success' : 'text-destructive';
	}

	function latestPoint(deck: Deck) {
		const index = latestIndex(deck);
		return index === null ? null : deck.points[index];
	}

	/** The deck missed the most recent period, so its figures are not current. */
	function isStale(deck: Deck): boolean {
		const index = latestIndex(deck);
		return index !== null && index < (report?.buckets.length ?? 0) - 1;
	}

	function hoveredPoint(deck: Deck) {
		if (!hovered || hovered.deck !== deckKey(deck)) return null;
		const point = deck.points[hovered.index];
		if (!point) return null;
		const metric = hovered.metric;
		return {
			bucket: point.bucket,
			matches: point.matches,
			metric,
			value: seriesOf(deck, metric)[hovered.index] ?? null,
			// The plotted win rate is shrunk toward the field, so the record it was
			// computed from is worth having next to it - the same pairing the meta
			// table draws under its own win column.
			raw: metric === 'win' ? point.rawWinPercentage : null,
			// The lift is a ratio; the rate and the expectation it divides go beside
			// it, as they do under the meta table's column.
			rates:
				metric === 'conversion' &&
				point.conversionPercentage !== null &&
				point.expectedConversionPercentage !== null
					? { rate: point.conversionPercentage, expected: point.expectedConversionPercentage }
					: null
		};
	}

	/**
	 * Up to six archetypes, chosen, or the top of the standings.
	 *
	 * The default is the field as it ranks itself, which answers "what is going
	 * on"; a chosen handful answers "how do these compare", which is the question
	 * somebody has when they already know which decks they care about. Six
	 * because the plots are drawn small: past that the grid stops being a
	 * comparison and becomes a wall.
	 */
	const MAX_PICKED = 6;

	let picked = $state<PickedDeck[]>([]);

	type PickedDeck = { id: string; label: string };

	const deckOptions = $derived(
		(report?.decks ?? []).map((deck) => ({
			id: deckKey(deck),
			label: deckLabel(deck.leader, deck.base)
		}))
	);

	async function searchDecks(search: string): Promise<PickedDeck[]> {
		const needle = search.trim().toLowerCase();
		return deckOptions
			.filter((option) => !needle || option.label.toLowerCase().includes(needle))
			.slice(0, 20);
	}

	function pickDecks(chosenDecks: PickedDeck[]) {
		picked = chosenDecks.slice(-MAX_PICKED);
	}

	const visible = $derived(
		picked.length > 0
			? (report?.decks ?? []).filter((deck) => picked.some((entry) => entry.id === deckKey(deck)))
			: (report?.decks ?? []).slice(0, reveal.count)
	);
	const total = $derived(report?.decks.length ?? 0);

	async function load(q: string) {
		loading = true;
		loadError = false;
		const [result, error] = await api.request('meta.meta.deck_trend', { query: { q } }).safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		report = result.data;
		reveal.reset();
	}

	$effect(() => {
		cardArtState.load();
		// Held until the default scope is in place, so the grid is never drawn
		// once over every set and then again over one.
		if (!ready) return;
		load(query.param);
	});
</script>

{#snippet plot(deck: Deck, metric: Metric, heading: string)}
	{@const value = latest(deck, metric)}
	{@const domain = domainOf(metric)}
	{@const show = formatOf(metric)}
	<div class="flex min-w-0 flex-col gap-1.5">
		<span class="text-sm font-medium text-muted-foreground">{heading}</span>
		<!-- Proportional figures, not tabular: these are standalone values, and
			 equal-width digits make them look loose at this size. -->
		<div class="flex flex-wrap items-baseline gap-x-2">
			<span class="text-2xl font-semibold">{value === null ? '—' : show(value)}</span>
			<span
				class="text-sm whitespace-nowrap {deltaClass(deck, metric)}"
				title={deltaLabel(deck, metric)}
			>
				{deltaText(deck, metric)}
			</span>
		</div>
		<!-- The axis is HTML beside the SVG, not text inside it: the chart scales
			 to its column, and text in a scaled viewBox would render at a
			 different size in every breakpoint. -->
		<div class="relative pl-11">
			{#each axisTicks(metric) as tick (tick)}
				<span
					class="absolute left-0 -translate-y-1/2 text-xs tabular-nums {tick === referenceOf(metric)
						? 'font-medium text-foreground'
						: 'text-muted-foreground'}"
					style="top: {topPercent(tick, domain)}%"
				>
					{show(tick)}
				</span>
			{/each}
			<LineChart
				values={seriesOf(deck, metric)}
				{domain}
				format={show}
				labels={(report?.buckets ?? []).map(weekLabel)}
				colorClass={aspectText(deck.aspect)}
				reference={referenceOf(metric)}
				activeIndex={hovered?.deck === deckKey(deck) ? hovered.index : null}
				onhover={(index) =>
					(hovered = index === null ? null : { deck: deckKey(deck), index, metric })}
			/>
		</div>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle
		title={m.trend_title()}
		subtitle={m.trend_subtitle()}
		back={resolve('/meta')}
		backLabel={m.trend_back()}
	/>

	<!-- One filter row above everything it scopes, rather than a control inside
		 each card: every plot has to be showing the same slice for the grid to be
		 a comparison at all. -->
	<FilterBar {filters} {query} />

	<MethodLinks
		topics={[
			{ topic: 'share', label: m.meta_share() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<!-- What to plot, and for whom: the metrics on the left because they change
		 every card, the archetypes on the right because they change which cards
		 there are. -->
	<div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
		<div class="flex flex-col gap-2">
			<span class="text-xs text-muted-foreground">{m.trend_metrics()}</span>
			<div class="flex flex-wrap gap-2">
				{#each METRICS as entry (entry.id)}
					{@const on = chosen.includes(entry.id)}
					<Button
						variant={on ? 'primary' : 'outline'}
						size="sm"
						aria-pressed={on}
						onclick={() => toggleMetric(entry.id)}
					>
						{entry.label()}
					</Button>
				{/each}
			</div>
		</div>

		{#if deckOptions.length > 0}
			<div class="w-full lg:max-w-sm">
				<Autocomplete
					label={m.trend_pick_decks()}
					hint={m.trend_pick_decks_hint({ max: MAX_PICKED })}
					placeholder={m.filters_search()}
					selected={picked}
					fetcher={searchDecks}
					getId={(option: PickedDeck) => option.id}
					getLabel={(option: PickedDeck) => option.label}
					onchange={pickDecks}
				/>
			</div>
		{/if}
	</div>

	<p class="text-sm text-muted-foreground">{m.trend_hint()}</p>
	{#if picked.length === 0}
		<p class="-mt-4 text-sm text-muted-foreground">{m.trend_order()}</p>
	{/if}

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if loading && !report}
		<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
			{#each { length: 4 }, plotCard (plotCard)}
				<Card>
					<div class="flex flex-col gap-4">
						<div class="flex items-center gap-3">
							<Skeleton class="h-14 w-21 shrink-0" rounded="md" />
							<div class="flex min-w-0 flex-1 flex-col gap-1.5">
								<Skeleton class="h-3.5 w-1/2" />
								<Skeleton class="h-3 w-1/3" />
								<Skeleton class="h-3 w-2/3" />
							</div>
						</div>
						<div
							class="grid grid-cols-1 gap-4 {chosen.length > 2
								? 'sm:grid-cols-2 xl:grid-cols-4'
								: 'sm:grid-cols-2'}"
						>
							<Skeleton class="h-28 w-full" rounded="md" />
							<Skeleton class="h-28 w-full" rounded="md" />
						</div>
					</div>
				</Card>
			{/each}
		</div>
	{:else if report && (report.decks.length === 0 || report.buckets.length === 0)}
		<p class="text-sm text-muted-foreground">{m.trend_empty()}</p>
	{:else if report}
		{#if report.buckets.length < 2}
			<p class="text-sm text-muted-foreground">{m.trend_single_period()}</p>
		{/if}

		<!-- Held at reduced opacity while refetching rather than replaced by a
			 skeleton: the grid keeps its height and nothing jumps. -->
		<div class={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
			<!-- Two cards to a row once there is a laptop's width for it. A single
				 full-width card gave one archetype the whole page and pushed the
				 second below the fold, when the point of small multiples is
				 comparing them; below lg the card's own two plots already need the
				 width, so it goes back to one. -->
			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				{#each visible as deck (deckKey(deck))}
					{@const point = hoveredPoint(deck)}
					{@const current = latestPoint(deck)}
					<Card>
						<div class="flex flex-col gap-4">
							<div class="flex min-w-0 items-center gap-3">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the pair as a query string -->
								<a href={deckHref(deck)} class="flex min-w-0 items-center gap-3 hover:underline">
									<CardImage name={deck.leader} type="Leader" class="h-14 w-21 shrink-0 bg-muted" />
									<span class="flex min-w-0 flex-col">
										<span class="truncate font-semibold" title={deck.leader}>
											{deck.leader}
										</span>
										<span class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
											<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
											<span class="truncate">{deck.base}</span>
										</span>
										<!-- Sample size beside the figures rather than only on hover: 58%
											 off six games and 58% off two hundred read identically at this
											 size, and the grid is full of the former. Amber once the deck
											 missed the latest period - the figures are still true, they are
											 just not about now.

											 Wrapping, not truncating: it is a sentence with three facts in
											 it, and the column is narrow enough that truncation cut it after
											 the first. -->
										{#if current}
											<span
												class="text-sm tabular-nums {isStale(deck)
													? 'text-warning'
													: 'text-muted-foreground'}"
											>
												{m.trend_latest({
													week: periodLabel(current.bucket),
													decks: current.decks,
													matches: current.matches
												})}
											</span>
										{/if}
									</span>
								</a>
							</div>

							<!-- Both measures side by side, each on its own axis. One plot with
								 two y-scales would invent a correlation between share and win
								 rate that is not in the data. -->
							<div
								class="grid grid-cols-1 gap-4 {chosen.length > 2
									? 'sm:grid-cols-2 xl:grid-cols-4'
									: 'sm:grid-cols-2'}"
							>
								{#each METRICS.filter((entry) => chosen.includes(entry.id)) as entry (entry.id)}
									{@render plot(deck, entry.id, entry.label())}
								{/each}
							</div>

							<!-- What the horizontal axis covers, as a sentence. Two bare dates at
								 opposite ends of the row was the shortest way to say it and the
								 least legible: nothing on screen said they were the two ends of a
								 range rather than two unrelated readings. -->
							<div class="text-sm text-muted-foreground">
								{#if point}
									<!-- Named, because the two plots share this line: without the metric
										 the reading belongs to whichever one the reader assumes. -->
									<span class="tabular-nums">
										{periodLabel(point.bucket)} ·
										{METRICS.find((entry) => entry.id === point.metric)?.label() ?? ''}
										{m.trend_point_detail({
											value: point.value === null ? '—' : formatOf(point.metric)(point.value),
											matches: point.matches
										})}
										{#if point.raw !== null}
											· {m.trend_point_raw({ value: format(point.raw) })}
										{/if}
										{#if point.rates !== null}
											· {m.meta_conversion_rates({
												rate: point.rates.rate.toFixed(1),
												expected: point.rates.expected.toFixed(1)
											})}
										{/if}
									</span>
								{:else}
									<span class="tabular-nums">
										{m.trend_axis_range({
											start: periodLabel(report.buckets[0]),
											end: periodLabel(report.buckets.at(-1)!)
										})}
									</span>
								{/if}
							</div>
						</div>
					</Card>
				{/each}
			</div>

			{#if total > 0}
				<p class="pt-4 text-center text-xs text-muted-foreground tabular-nums">
					{m.common_showing({ shown: visible.length, total })}
				</p>
			{/if}
			{#if visible.length < total}
				<div use:reveal.sentinel={() => total} class="h-10"></div>
			{/if}
		</div>
	{/if}
</div>
