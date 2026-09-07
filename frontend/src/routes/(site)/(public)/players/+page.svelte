<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { PageProps } from './$types';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import { confidenceFloor } from '$lib/confidence';
	import { createCareerListQuery } from '$lib/facets.svelte';
	import { clearFiltersAction, type FilterDescriptor } from '$lib/list-query.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.index']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	let loadError = $state(false);

	/**
	 * Never scoped, unlike the other data tables.
	 *
	 * Every number here is an aggregate over a player's whole record, and the
	 * page it opens shows that record; when the table was narrowed to the sticky
	 * set/format scope and the detail page was not, a row reading "1 tournament"
	 * opened onto a page listing twelve.
	 */
	const query = createCareerListQuery();

	/**
	 * The name, and nothing else.
	 *
	 * This table is a way in to a player's history, not a report about the
	 * field: a set or a format filter here narrows the aggregates in the row
	 * but not the career page the row opens, which is the disagreement that put
	 * the two out of step in the first place. Whoever wants the field cut by set
	 * is on /meta, where every number answers to the cut.
	 */
	const filters: FilterDescriptor[] = $derived([
		{ field: 'name', label: m.filter_name(), type: 'text' }
	]);

	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	/**
	 * The match counts seen so far, so the colouring bar can be read off the
	 * table rather than fixed; see confidenceFloor. Only the loaded rows are
	 * available - the list is paged - so it firms up as the reader scrolls
	 * rather than being right from the first batch.
	 */
	let seenMatchCounts = $state<number[]>([]);
	const minMatches = $derived(confidenceFloor(seenMatchCounts, 3));

	async function loadMore(startIndex: number, count: number): Promise<Player[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('players.players.index', {
				query: {
					page,
					perPage: count,
					q: query.param
				}
			})
			.safe();
		if (error) {
			loadError = true;
			return [];
		}
		loadError = false;
		seenMatchCounts = [
			...(startIndex === 0 ? [] : seenMatchCounts),
			...result.data.map((player) => player.matchCount)
		];
		return result.data;
	}
</script>

{#snippet nameCell(p: Player)}
	<div class="flex min-w-0 items-center gap-2">
		<!-- The avatar sits in a slot of its own rather than hugging the name, so
			 every row's name starts at the same x whatever the avatar is. -->
		<span class="flex w-10 shrink-0 justify-center">
			<PlayerAvatar name={p.name} src={p.profileImageUrl} />
		</span>
		<!-- Wrapping rather than truncating: `truncate` would set the name on one
			 line, which makes the column's minimum width the longest name in the
			 batch and pushes the whole table into sideways scrolling. -->
		<div class="flex min-w-0 flex-col leading-tight">
			<span class="font-medium">{p.name}</span>
			{#if p.latestArchetype}
				<span class="text-xs text-muted-foreground">{p.latestArchetype}</span>
			{/if}
			<!-- The events played, where its own column does not fit: three number
				 columns and a wrapping name is more than 390px holds. -->
			<span
				class="flex items-center gap-1 text-xs text-muted-foreground tabular-nums sm:hidden"
				aria-label={m.players_column_tournaments()}
			>
				<Trophy class="size-3 shrink-0" aria-hidden="true" />
				{p.tournamentCount}
			</span>
		</div>
	</div>
{/snippet}
{#snippet tournamentsCell(p: Player)}
	<span class="tabular-nums">{p.tournamentCount}</span>
{/snippet}
{#snippet matchesCell(p: Player)}
	<span class="tabular-nums">{p.matchCount}</span>
{/snippet}
{#snippet matchWinCell(p: Player)}
	<!-- Coloured only once there are enough matches to mean anything; a 2-0
		 weekend is not a 100% player. -->
	<span
		class="tabular-nums {p.matchCount < minMatches
			? 'text-muted-foreground'
			: p.matchWinPercentage >= 55
				? 'text-success'
				: p.matchWinPercentage <= 45
					? 'text-destructive'
					: ''}"
	>
		{p.matchWinPercentage.toFixed(1)}%
	</span>
{/snippet}
{#snippet gameWinCell(p: Player)}
	<span class="text-muted-foreground tabular-nums">{p.gameWinPercentage.toFixed(1)}%</span>
{/snippet}
{#snippet lastSeenCell(p: Player)}
	<span class="whitespace-nowrap text-muted-foreground tabular-nums">
		{formatDate(p.lastSeen)}
	</span>
{/snippet}
{#snippet viewCell(p: Player)}
	<div class="flex justify-end">
		<Button
			variant="ghost"
			size="sm"
			href={resolve('/(site)/(public)/players/[id]', { id: String(p.id) })}
		>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<!-- On a phone the table had room for the name and one percentage; the rest of
	 a player's record - events, matches, game win, last seen - was behind three
	 breakpoints nobody on a phone reaches. Stacked, it all fits. -->
{#snippet playerCard(p: Player)}
	<a
		href={resolve('/(site)/(public)/players/[id]', { id: String(p.id) })}
		class="flex flex-col gap-2 p-3.5"
	>
		<div class="flex min-w-0 items-center gap-2">
			<PlayerAvatar name={p.name} src={p.profileImageUrl} />
			<div class="flex min-w-0 flex-col leading-tight">
				<span class="truncate text-base font-semibold">{p.name}</span>
				{#if p.latestArchetype}
					<span class="truncate text-sm text-muted-foreground">{p.latestArchetype}</span>
				{/if}
				<!-- The date reads as a sentence, not as a figure: as the fourth
					 column of a four-up stat row it was a ten-character number under a
					 two-word label, and on a 390px screen both ran past their column. -->
				<span class="truncate text-xs text-muted-foreground tabular-nums">
					{m.players_column_last_seen()}: {formatDate(p.lastSeen)}
				</span>
			</div>
		</div>
		<div class="grid grid-cols-3 gap-2 border-t border-border pt-2">
			<Stat label={m.players_column_tournaments()} value={String(p.tournamentCount)} />
			<Stat label={m.players_column_matches()} value={String(p.matchCount)} />
			<Stat
				label={m.players_column_match_win()}
				value="{p.matchWinPercentage.toFixed(1)}%"
				valueClass={p.matchCount < minMatches
					? 'text-muted-foreground'
					: p.matchWinPercentage >= 55
						? 'text-success'
						: p.matchWinPercentage <= 45
							? 'text-destructive'
							: ''}
			/>
		</div>
	</a>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.players_title()} />

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.players_column_name(), cell: nameCell, sortField: 'name' },
			{
				key: 'tournaments',
				header: m.players_column_tournaments(),
				cell: tournamentsCell,
				class: 'hidden sm:table-cell',
				sortField: 'tournamentCount'
			},
			{
				key: 'matches',
				header: m.players_column_matches(),
				cell: matchesCell,
				class: 'hidden sm:table-cell',
				sortField: 'matchCount'
			},
			{
				key: 'matchWin',
				header: m.players_column_match_win(),
				cell: matchWinCell,
				sortField: 'matchWinPercentage'
			},
			{
				key: 'gameWin',
				header: m.players_column_game_win(),
				cell: gameWinCell,
				class: 'hidden lg:table-cell',
				sortField: 'gameWinPercentage'
			},
			{
				key: 'lastSeen',
				header: m.players_column_last_seen(),
				cell: lastSeenCell,
				class: 'hidden md:table-cell',
				sortField: 'lastSeen'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		error={loadError}
		initial={data.players ?? undefined}
		initialKey={data.q}
		resetKey={query.param}
		card={playerCard}
		cardHeight={132}
		emptyAction={clearFilters}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
