<script lang="ts" module>
	/** The figures a deck can be read on, in the one order they are ever shown in. */
	export const META_COLUMNS = [
		'relevance',
		'win',
		'metaWin',
		'conversion',
		'matchWin',
		'record',
		'matches',
		'meta'
	] as const;

	export type MetaColumn = (typeof META_COLUMNS)[number];
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { BAND_CLASS, BAND_LABEL, formatInterval, intervalClass } from '$lib/bands';
	import { confidenceFloor, weakClass } from '$lib/confidence';
	import { createReveal } from '$lib/viewport.svelte';
	import { formatCount } from '$lib/utils';
	import { META_COLUMN_LABELS, shareShown } from './columns';
	import MovementMark from './MovementMark.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import IntervalBar from '$lib/components/common/IntervalBar.svelte';
	import Meter from '$lib/components/common/Meter.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage, { type EmptyAction } from '$lib/components/common/StateMessage.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import type { ListSort } from '$shared/list_query';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	/**
	 * The standings, as a table where there is room and as one line per deck where
	 * there is not.
	 *
	 * On a phone a deck used to be a card with five labelled figures: three decks to
	 * a screen, in a list whose whole use is comparing one with the next. Now it is a
	 * row like the table's, with the share always there and one figure of the reader's
	 * choosing beside it.
	 */
	interface Props {
		/** In the order on screen. */
		rows: DeckScore[];
		/** Every row of the ranking, the ones a search has hidden included. */
		all: DeckScore[];
		columns: MetaColumn[];
		loading?: boolean;
		error?: boolean;
		sort: ListSort[];
		onsort: (field: string) => void;
		emptyAction?: EmptyAction;
		/** Where a row leads, or null on an axis whose rows are not archetypes. */
		href: (deck: DeckScore) => string | null;
	}

	let {
		rows,
		all,
		columns,
		loading = false,
		error = false,
		sort,
		onsort,
		emptyAction,
		href
	}: Props = $props();

	const ranks = $derived(new Map(all.map((deck, index) => [deck.label, index + 1])));
	const peakRelevance = $derived(Math.max(...all.map((deck) => deck.metaRelevance), 1));

	const phoneShare = $derived(shareShown(sort));
	const phoneShareOf = (deck: DeckScore) =>
		phoneShare === 'relevance' ? deck.metaRelevance : deck.metaPercentage;
	const phonePeak = $derived(Math.max(...all.map(phoneShareOf), 1));

	/** Read off the scope rather than fixed: see confidenceFloor. */
	const minConversionEntries = $derived(
		confidenceFloor(
			all.map((deck) => deck.conversionEntries),
			2
		)
	);

	const reveal = createReveal(40);
	const revealed = $derived(rows.slice(0, reveal.count));
	$effect(() => {
		void all;
		reveal.reset();
	});

	/** The figure beside the share on a phone: the one ordered by, if it is not the share's own. */
	const PHONE_FIGURES: MetaColumn[] = ['win', 'metaWin', 'conversion'];
	const phoneFigure = $derived(
		PHONE_FIGURES.find((key) => key === sort[0]?.field) ?? ('win' as const)
	);

	const TABLE_COLUMNS: Record<MetaColumn, Column<DeckScore>> = {
		relevance: { key: 'relevance', header: '', cell: relevanceCell, sortField: 'relevance' },
		meta: { key: 'meta', header: '', cell: shareCell, sortField: 'meta' },
		win: { key: 'win', header: '', cell: winCell, sortField: 'win' },
		metaWin: { key: 'metaWin', header: '', cell: metaWinCell, sortField: 'metaWin' },
		conversion: { key: 'conversion', header: '', cell: conversionCell, sortField: 'conversion' },
		matchWin: { key: 'matchWin', header: '', cell: matchWinCell },
		record: { key: 'record', header: '', cell: recordCell },
		matches: { key: 'matches', header: '', cell: matchesCell, sortField: 'matches' }
	};

	const tableColumns = $derived<Column<DeckScore>[]>([
		{ key: 'rank', header: m.meta_rank(), cell: rankCell, align: 'right', class: 'w-12' },
		{ key: 'deck', header: m.meta_deck(), cell: deckCell, sortField: 'deck', class: 'w-full' },
		...META_COLUMNS.filter((key) => columns.includes(key)).map((key) => ({
			...TABLE_COLUMNS[key],
			header: META_COLUMN_LABELS[key](),
			align: 'right' as const
		}))
	]);

	const metaWinTitle = (deck: DeckScore) =>
		`${BAND_LABEL[deck.band]()}. ${m.meta_interval_title({
			interval: formatInterval(deck.metaWinInterval),
			raw:
				deck.rawMetaWinPercentage === null
					? m.meta_meta_win_none()
					: percent(deck.rawMetaWinPercentage)
		})}`;

	const winTitle = (deck: DeckScore) =>
		`${m.meta_interval_title({
			interval: formatInterval(deck.winInterval),
			raw: percent(deck.rawWinPercentage)
		})} ${m.meta_games_detail({ games: formatCount(deck.totalGames) })}`;
</script>

{#snippet rankCell(deck: DeckScore)}
	<span class="text-muted-foreground tabular-nums">{ranks.get(deck.label)}</span>
{/snippet}

{#snippet deckCell(deck: DeckScore)}
	{@const link = href(deck)}
	{#if link}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller resolves the archetype's route -->
		<a href={link} class="block max-w-92 min-w-44 hover:text-primary">
			<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} />
		</a>
	{:else}
		<span class="block max-w-92 min-w-44">
			<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} />
		</span>
	{/if}
{/snippet}

{#snippet relevanceCell(deck: DeckScore)}
	<span class="flex items-center justify-end gap-2.5">
		<Meter value={deck.metaRelevance} peak={peakRelevance} class="hidden w-16 xl:block" />
		<span class="flex items-center gap-1">
			<MovementMark {deck} />
			<span class="font-semibold tabular-nums">{percent(deck.metaRelevance)}</span>
		</span>
	</span>
{/snippet}

{#snippet shareCell(deck: DeckScore)}
	<span class="tabular-nums" title={m.meta_share_entries({ entries: formatCount(deck.entries) })}>
		{percent(deck.metaPercentage)}
	</span>
{/snippet}

{#snippet winCell(deck: DeckScore)}
	<span class="font-semibold tabular-nums {intervalClass(deck.winInterval)}" title={winTitle(deck)}>
		{percent(deck.winPercentage)}
	</span>
{/snippet}

{#snippet metaWinCell(deck: DeckScore)}
	<span class="flex items-center justify-end gap-2.5" title={metaWinTitle(deck)}>
		<IntervalBar
			value={deck.metaWinPercentage}
			interval={deck.metaWinInterval}
			class="hidden w-20 lg:block"
		/>
		<span class="w-12 font-semibold tabular-nums {BAND_CLASS[deck.band]}">
			{percent(deck.metaWinPercentage)}
		</span>
	</span>
{/snippet}

{#snippet conversionCell(deck: DeckScore)}
	{#if deck.conversionPercentage === null || deck.conversionLift === null}
		<span class="text-muted-foreground">—</span>
	{:else}
		<!-- The lift is the figure because it is what the column sorts by; the rate alone
			 read as unsorted, a cut being far easier to make at a small event. -->
		<span
			class="flex flex-col"
			title={m.meta_conversion_detail({
				raw: decimal(deck.rawConversionPercentage ?? 0),
				entries: deck.conversionEntries
			})}
		>
			<span
				class="font-semibold tabular-nums {weakClass(deck.conversionEntries, minConversionEntries)}"
			>
				{m.meta_conversion_lift({ lift: decimal(deck.conversionLift, 2) })}
			</span>
			<span class="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
				{m.meta_conversion_rates({
					rate: decimal(deck.conversionPercentage, 0),
					expected: decimal(deck.expectedConversionPercentage ?? 0, 0)
				})}
			</span>
		</span>
	{/if}
{/snippet}

{#snippet matchWinCell(deck: DeckScore)}
	<span class="tabular-nums">{percent(deck.matchWinPercentage)}</span>
{/snippet}

{#snippet recordCell(deck: DeckScore)}
	<span class="whitespace-nowrap tabular-nums">
		{m.matchups_record({
			wins: deck.matchWins,
			draws: deck.matchDraws,
			losses: deck.matchLosses
		})}
	</span>
{/snippet}

{#snippet matchesCell(deck: DeckScore)}
	<span class="text-muted-foreground tabular-nums">{formatCount(deck.totalMatches)}</span>
{/snippet}

{#snippet phoneFigureCell(deck: DeckScore)}
	{#if phoneFigure === 'win'}
		<span class={intervalClass(deck.winInterval)}>{percent(deck.winPercentage)}</span>
	{:else if phoneFigure === 'metaWin'}
		<span class={BAND_CLASS[deck.band]}>{percent(deck.metaWinPercentage)}</span>
	{:else}
		<span class={weakClass(deck.conversionEntries, minConversionEntries)}>
			{deck.conversionLift === null
				? '—'
				: m.meta_conversion_lift({ lift: decimal(deck.conversionLift, 2) })}
		</span>
	{/if}
{/snippet}

{#snippet phoneSub(deck: DeckScore)}
	{#if phoneFigure === 'conversion'}
		{#if deck.expectedConversionPercentage !== null}
			{m.meta_conversion_expected({ expected: decimal(deck.expectedConversionPercentage, 0) })}
		{/if}
	{:else}
		{m.meta_match_count({ count: formatCount(deck.totalMatches) })}
	{/if}
{/snippet}

<div class="sm:hidden">
	<div
		class="flex h-9 items-center gap-2 border-b border-border text-[0.8125rem] text-muted-foreground"
	>
		<span class="flex-1 pl-8">{m.meta_deck()}</span>
		<span class="w-20 text-right">{META_COLUMN_LABELS[phoneShare]()}</span>
		<span class="w-20 truncate text-right text-foreground">{META_COLUMN_LABELS[phoneFigure]()}</span
		>
	</div>
	{#if loading}
		{#each { length: 10 }, index (index)}
			<div class="flex h-14 items-center gap-2.5 border-b border-border/60 pl-8">
				<Skeleton class="size-9 shrink-0" rounded="md" />
				<div class="flex min-w-0 flex-1 flex-col gap-1.5">
					<Skeleton class="h-3.5 w-2/3" />
					<Skeleton class="h-3 w-1/2" />
				</div>
				<Skeleton class="h-4 w-24" />
			</div>
		{/each}
	{:else if error || rows.length === 0}
		<div class="py-6 {error ? 'text-destructive' : 'text-muted-foreground'}">
			<StateMessage state={error ? 'error' : 'empty'} {emptyAction} />
		</div>
	{:else}
		<ol>
			{#each revealed as deck (deck.label)}
				{@const link = href(deck)}
				<li class="border-b border-border/60">
					<svelte:element
						this={link ? 'a' : 'div'}
						href={link ?? undefined}
						class="flex min-h-14 items-center gap-2 py-1.5 active:bg-accent/50"
					>
						<span class="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
							{ranks.get(deck.label)}
						</span>
						<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} class="flex-1" />
						<span class="flex w-15 shrink-0 flex-col items-end gap-1 text-[0.95rem] tabular-nums">
							<span class="flex items-center gap-0.5">
								<MovementMark {deck} />
								{percent(phoneShareOf(deck))}
							</span>
							<Meter value={phoneShareOf(deck)} peak={phonePeak} class="h-1 w-10" />
						</span>
						<span class="flex w-20 shrink-0 flex-col items-end tabular-nums">
							<span class="text-base leading-5 font-semibold">{@render phoneFigureCell(deck)}</span>
							<span class="text-xs whitespace-nowrap text-muted-foreground"
								>{@render phoneSub(deck)}</span
							>
						</span>
					</svelte:element>
				</li>
			{/each}
		</ol>
		{#if revealed.length < rows.length}
			<div use:reveal.sentinel={() => rows.length} class="h-10"></div>
		{/if}
	{/if}
</div>

<div class="hidden sm:block">
	<Table
		columns={tableColumns}
		{rows}
		rowKey={(deck) => deck.label}
		{loading}
		{error}
		{sort}
		onSort={onsort}
		{emptyAction}
		fit
	/>
</div>
