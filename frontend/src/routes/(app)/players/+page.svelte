<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { FilterModifier } from '$lib/components/common/FilterChips.svelte';
	import type { FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.index']['types']['response']['data'][number];

	/** Below this a win rate is noise rather than a read on the player. */
	const MIN_MATCHES = 10;

	let loadError = $state(false);
	let filterValues = $state<Record<string, string>>({});

	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];

	const modifiers: FilterModifier[] = [
		{
			key: 'active',
			label: m.filters_active_players(),
			hint: m.filters_active_players_hint(),
			query: { minMatches: '10' }
		},
		{
			key: 'regulars',
			label: m.filters_regulars(),
			hint: m.filters_regulars_hint(),
			query: { minTournaments: '3' }
		}
	];

	const resetKey = $derived(JSON.stringify(filterValues));

	async function loadMore(startIndex: number, count: number): Promise<Player[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('players.players.index', {
				query: {
					page,
					perPage: count,
					search: filterValues.search || undefined,
					minMatches: filterValues.minMatches ? Number(filterValues.minMatches) : undefined,
					minTournaments: filterValues.minTournaments
						? Number(filterValues.minTournaments)
						: undefined
				}
			})
			.safe();
		if (error) {
			loadError = true;
			return [];
		}
		loadError = false;
		return result.data;
	}
</script>

{#snippet nameCell(p: Player)}
	<div class="flex flex-col leading-tight">
		<span class="font-medium">{p.name}</span>
		{#if p.topArchetype}
			<span class="text-xs text-muted-foreground">{p.topArchetype}</span>
		{/if}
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
		class="tabular-nums {p.matchCount < MIN_MATCHES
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
		{typeof p.lastSeen === 'string' ? p.lastSeen.slice(0, 10) : '—'}
	</span>
{/snippet}
{#snippet viewCell(p: Player)}
	<div class="flex justify-end">
		<Button variant="ghost" size="sm" href={resolve('/(app)/players/[id]', { id: String(p.id) })}>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.players_title()}</h1>

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.players_column_name(), cell: nameCell },
			{ key: 'tournaments', header: m.players_column_tournaments(), cell: tournamentsCell },
			{
				key: 'matches',
				header: m.players_column_matches(),
				cell: matchesCell,
				class: 'hidden sm:table-cell'
			},
			{ key: 'matchWin', header: m.players_column_match_win(), cell: matchWinCell },
			{
				key: 'gameWin',
				header: m.players_column_game_win(),
				cell: gameWinCell,
				class: 'hidden lg:table-cell'
			},
			{
				key: 'lastSeen',
				header: m.players_column_last_seen(),
				cell: lastSeenCell,
				class: 'hidden md:table-cell'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		{resetKey}
		error={loadError}
		{filters}
		{modifiers}
		{filterValues}
		onFilterChange={(values) => (filterValues = values)}
	/>
</div>
