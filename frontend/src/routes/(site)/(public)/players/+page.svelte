<script lang="ts">
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { cardArtState } from '$lib/cards.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import type { Column } from '$lib/components/common/Table.svelte';
	import { createCareerListQuery, facetsState } from '$lib/facets.svelte';
	import { clearFiltersAction, type FilterDescriptor } from '$lib/list-query.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';
	import { decimal, percent } from '$lib/figures';

	type Player = Registry['players.players.index']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	$effect(() => {
		cardArtState.load();
	});

	/**
	 * Never scoped, unlike the other tables: every number here is an aggregate over a
	 * whole record, and the page a row opens shows that record. Narrowed to the sticky
	 * set and format, a row reading "1 tournament" opened onto a page listing twelve.
	 */
	const query = createCareerListQuery();

	/** Country and dates cut the field without changing what is measured; set and format would. */
	const filters: FilterDescriptor[] = $derived([
		{ field: 'name', label: m.filter_name(), type: 'text' },
		{
			field: 'country',
			label: m.filter_country(),
			type: 'autocomplete',
			options: facetsState.countries
		},
		{ field: 'date', label: m.filter_date(), type: 'dateRange' }
	]);
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	let loadError = $state(false);

	async function loadMore(startIndex: number, count: number): Promise<Player[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('players.players.index', { query: { page, perPage: count, q: query.param } })
			.safe();
		loadError = Boolean(error);
		return error ? [] : result.data;
	}

	const playerHref = (player: Player) =>
		resolve('/(site)/(public)/players/[id]', { id: String(player.id) });

	/** A dash, not a zero: a player with no match has no rate, and a zero reads as a bad one. */
	const NONE = m.players_metric_none();
	const lift = (value: number | null) =>
		value === null ? NONE : m.meta_conversion_lift({ lift: decimal(value, 2) });

	/** Far enough from the field that a colour is worth it. */
	const CLEAR = 5;
	function ratingTone(rating: number | null): string {
		if (rating === null) return 'text-muted-foreground';
		if (rating >= 50 + CLEAR) return 'text-success';
		return rating <= 50 - CLEAR ? 'text-destructive' : '';
	}

	const columns: Column<Player>[] = [
		{ key: 'name', header: m.players_column_name(), cell: nameCell, sortField: 'name' },
		{ key: 'deck', header: m.players_column_latest(), cell: deckCell },
		{
			key: 'tournaments',
			header: m.players_column_tournaments(),
			cell: tournamentsCell,
			sortField: 'tournamentCount',
			align: 'right'
		},
		{
			key: 'matches',
			header: m.players_column_matches(),
			cell: matchesCell,
			sortField: 'matchCount',
			align: 'right'
		},
		{
			key: 'rating',
			header: m.players_column_rating(),
			cell: ratingCell,
			sortField: 'rating',
			align: 'right'
		},
		{
			key: 'top8',
			header: m.players_column_top8(),
			cell: top8Cell,
			sortField: 'top8',
			align: 'right'
		},
		{
			key: 'conversion',
			header: m.players_column_conversion(),
			cell: conversionCell,
			class: 'hidden lg:table-cell',
			sortField: 'conversion',
			align: 'right'
		},
		{
			key: 'consistency',
			header: m.players_column_consistency(),
			cell: consistencyCell,
			class: 'hidden xl:table-cell',
			sortField: 'consistency',
			align: 'right'
		},
		{
			key: 'lastSeen',
			header: m.players_column_last_seen(),
			cell: lastSeenCell,
			class: 'hidden md:table-cell',
			sortField: 'lastSeen',
			align: 'right'
		}
	];

	const help = [
		{ label: m.players_column_rating(), note: m.players_help_rating() },
		{ label: m.players_column_top8(), note: m.players_help_top8() },
		{ label: m.players_column_conversion(), note: m.players_help_conversion() },
		{ label: m.players_column_consistency(), note: m.players_help_consistency() }
	];
</script>

{#snippet nameCell(player: Player)}
	<a
		href={playerHref(player)}
		class="flex min-w-0 items-center gap-2.5 font-medium hover:underline"
	>
		<PlayerAvatar name={player.name} src={player.profileImageUrl} />
		<span class="max-w-[14rem] truncate" title={player.name}>{player.name}</span>
	</a>
{/snippet}

{#snippet deckCell(player: Player)}
	{#if player.latestDeck}
		<DeckName
			leader={player.latestDeck.leader}
			base={player.latestDeck.base}
			aspect={player.latestDeck.aspect}
			subtitle={false}
			size="sm"
		/>
	{/if}
{/snippet}

{#snippet tournamentsCell(player: Player)}
	<span class="tabular-nums">{player.tournamentCount}</span>
{/snippet}

{#snippet matchesCell(player: Player)}
	<span class="tabular-nums">{player.matchCount}</span>
{/snippet}

<!-- The raw rate and its sample sit in the tooltip: printed under every figure they made a
	 table of three lines a row, and the figure on top already accounts for them. -->
{#snippet ratingCell(player: Player)}
	<span
		class="font-semibold tabular-nums {ratingTone(player.rating)}"
		title={player.rating === null
			? undefined
			: m.players_rating_detail({
					raw: decimal(player.matchWinPercentage),
					matches: player.matchCount
				})}
	>
		{percent(player.rating)}
	</span>
{/snippet}

{#snippet top8Cell(player: Player)}
	<span class="whitespace-nowrap tabular-nums">
		{player.top8 || NONE}
		{#if player.titles > 0}
			<span class="block text-xs text-muted-foreground">
				{player.titles === 1
					? m.players_titles_one()
					: m.players_titles_many({ titles: player.titles })}
			</span>
		{/if}
	</span>
{/snippet}

{#snippet conversionCell(player: Player)}
	<span
		class="tabular-nums"
		title={player.conversion === null
			? undefined
			: m.players_conversion_detail({
					rate: decimal(player.conversion),
					expected: decimal(player.expectedConversion ?? 0),
					made: player.cutMade,
					events: player.cutEntries
				})}
	>
		{lift(player.conversionLift)}
	</span>
{/snippet}

{#snippet consistencyCell(player: Player)}
	<span
		class="tabular-nums"
		title={m.players_consistency_detail({
			won: player.winningEvents,
			events: player.playedEvents
		})}
	>
		{percent(player.consistency)}
	</span>
{/snippet}

{#snippet lastSeenCell(player: Player)}
	<span class="whitespace-nowrap text-muted-foreground tabular-nums">
		{formatDate(player.lastSeen)}
	</span>
{/snippet}

{#snippet playerCard(player: Player)}
	<a href={playerHref(player)} class="flex items-center gap-3 px-3 py-2">
		<PlayerAvatar name={player.name} src={player.profileImageUrl} />
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			<span class="truncate font-medium">{player.name}</span>
			<span class="truncate text-xs text-muted-foreground tabular-nums">
				{m.players_card_volume({
					tournaments: player.tournamentCount,
					matches: player.matchCount
				})}
			</span>
			{#if player.top8 > 0}
				<span class="truncate text-xs text-muted-foreground tabular-nums">
					{m.players_card_top8({ top8: player.top8 })}{player.titles > 0
						? ` · ${player.titles === 1 ? m.players_titles_one() : m.players_titles_many({ titles: player.titles })}`
						: ''}
				</span>
			{/if}
		</span>
		{#if player.latestDeck}
			<DeckName
				leader={player.latestDeck.leader}
				base={player.latestDeck.base}
				aspect={player.latestDeck.aspect}
				text={false}
				size="sm"
			/>
		{/if}
		<span class="w-14 shrink-0 text-right font-semibold tabular-nums {ratingTone(player.rating)}">
			{percent(player.rating)}
		</span>
	</a>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle title={m.players_title()} {help} />

	<FilterBar {filters} {query} />

	<InfiniteTable
		{columns}
		{loadMore}
		error={loadError}
		initial={data.players ?? undefined}
		initialKey={data.q}
		resetKey={query.param}
		rowHeight={50}
		card={playerCard}
		cardHeight={68}
		emptyAction={clearFilters}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
