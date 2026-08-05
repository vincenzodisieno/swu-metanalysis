<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.index']['types']['response']['data'][number];

	/** Below this a win rate is noise rather than a read on the player. */
	const MIN_MATCHES = 10;

	let loadError = $state(false);

	async function loadMore(startIndex: number, count: number): Promise<Player[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('players.players.index', {
				query: {
					page,
					perPage: count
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
			{#if p.topArchetype}
				<span class="text-xs text-muted-foreground">{p.topArchetype}</span>
			{/if}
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
		{formatDate(p.lastSeen)}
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
	<PageTitle title={m.players_title()} />

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.players_column_name(), cell: nameCell },
			{
				key: 'tournaments',
				header: m.players_column_tournaments(),
				cell: tournamentsCell
			},
			{
				key: 'matches',
				header: m.players_column_matches(),
				cell: matchesCell,
				class: 'hidden sm:table-cell'
			},
			{
				key: 'matchWin',
				header: m.players_column_match_win(),
				cell: matchWinCell
			},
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
		error={loadError}
	/>
</div>
