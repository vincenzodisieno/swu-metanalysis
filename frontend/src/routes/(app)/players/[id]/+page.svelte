<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createScopedListQuery, tournamentFilters } from '$lib/facets.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	type Player = Registry['players.players.show']['types']['response']['data'];

	const id = Number(page.params.id);

	let player = $state<Player | null>(null);
	let loadError = $state(false);

	/**
	 * The same default scope as the players table, and the same bar to widen it.
	 *
	 * Without this the row and the page it opens disagreed: the table counts a
	 * player's entries inside the set/format scope, this counted their whole
	 * career, so the two showed different tournament counts and win rates for
	 * the same player.
	 */
	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(tournamentFilters());

	$effect(() => {
		cardArtState.load();
		if (!ready) return;
		api
			.request('players.players.show', { params: { id }, query: { q: query.param } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = true;
					return;
				}
				loadError = false;
				player = result.data;
			});
	});
</script>

{#snippet stat(label: string, value: string)}
	<div class="flex flex-col">
		<dt class="text-xs text-muted-foreground">{label}</dt>
		<dd class="text-lg font-semibold tabular-nums">{value}</dd>
	</div>
{/snippet}

<div class="mx-auto flex w-full max-w-4xl flex-col gap-6">
	<div class="flex flex-col gap-1">
		<button
			type="button"
			class="inline-flex w-fit items-center gap-1 text-sm text-primary hover:underline"
			onclick={() => history.back()}
		>
			<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
			{m.deck_back()}
		</button>
		<PageTitle title={m.players_detail_title()} />
	</div>

	<FilterBar {filters} {query} />

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if player}
		<Card>
			<div class="flex flex-col gap-4">
				<div class="flex min-w-0 items-center gap-3">
					<PlayerAvatar name={player.name} src={player.profileImageUrl} class="size-12" />
					<span class="truncate text-lg font-semibold">{player.name}</span>
				</div>
				<dl class="grid grid-cols-2 gap-4 sm:grid-cols-5">
					{@render stat(m.players_stat_tournaments(), String(player.stats.tournaments))}
					{@render stat(m.players_stat_games(), String(player.stats.games))}
					{@render stat(m.players_stat_win(), `${player.stats.gameWinPercentage.toFixed(1)}%`)}
					{@render stat(
						m.players_stat_best(),
						player.stats.bestPlacement === null ? '—' : `#${player.stats.bestPlacement}`
					)}
					{@render stat(m.players_stat_top8(), String(player.stats.top8))}
				</dl>
			</div>
		</Card>

		<Card>
			{#if player.tournaments.length > 0}
				<div class="overflow-x-auto">
					<table class="w-full text-left text-sm">
						<thead class="border-b border-border text-muted-foreground">
							<tr>
								<th class="py-2 pr-4 font-medium whitespace-nowrap">
									{m.tournaments_column_date()}
								</th>
								<th class="py-2 pr-4 font-medium whitespace-nowrap">
									{m.tournaments_column_type()}
								</th>
								<th class="py-2 pr-4 font-medium whitespace-nowrap">
									{m.tournaments_column_format()}
								</th>
								<th class="py-2 pr-4 font-medium">{m.players_column_deck()}</th>
								<th class="py-2 pr-4 font-medium whitespace-nowrap">{m.players_placement()}</th>
								<th class="py-2 pr-4 font-medium whitespace-nowrap">{m.players_record()}</th>
								<th class="py-2 font-medium"></th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border">
							{#each player.tournaments as t (t.id)}
								<tr>
									<td class="truncate py-2 pr-4"
										>{formatDate(typeof t.date === 'string' ? t.date : null)}</td
									>
									<td class="truncate py-2 pr-4">{t.type}</td>
									<td class="py-2 pr-4"><FormatBadge format={t.format} /></td>
									<!-- The deck brought to that event, which is the thing you came to
										 this page to find out. min-w-0 down the flex chain: without it the
										 leader name pushed past the column and over the placement cell
										 next to it instead of truncating. -->
									<td class="min-w-0 py-2 pr-4">
										{#if t.leader}
											<div class="flex min-w-0 items-center gap-2">
												<CardImage
													name={t.leader}
													type="Leader"
													class="h-12 w-16 shrink-0 bg-muted"
												/>
												<div class="flex min-w-0 flex-col leading-tight">
													{#if t.entryId}
														<a
															class="block max-w-40 truncate text-primary hover:underline"
															href={resolve('/(app)/entries/[id]', { id: String(t.entryId) })}
															title={t.leader}
														>
															{t.leader}
														</a>
													{:else}
														<span class="block max-w-40 truncate" title={t.leader}>{t.leader}</span>
													{/if}
													<span
														class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
													>
														<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(t.aspect)}"
														></span>
														<span class="max-w-32 truncate" title={t.base ?? undefined}>
															{t.base ?? '—'}
														</span>
													</span>
												</div>
											</div>
										{:else}
											<span class="text-muted-foreground">—</span>
										{/if}
									</td>
									<td class="py-2 pr-4">{t.placement ?? '—'}</td>
									<!-- Three numbers that mean three different things; colouring them
										 saves reading the header to remember which is which. -->
									<td class="py-2 pr-4 tabular-nums">
										<span class="text-success">{t.wins}</span><span class="text-muted-foreground"
											>-</span
										><span class="text-destructive">{t.losses}</span><span
											class="text-muted-foreground">-{t.draws}</span
										>
									</td>
									<td class="py-2 text-right">
										<a
											class="inline-flex items-center gap-1 text-primary hover:underline"
											href={resolve('/(app)/tournaments/[id]', { id: String(t.id) })}
										>
											{m.common_view()}
											<ChevronRight class="size-3.5 shrink-0" aria-hidden="true" />
										</a>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{/if}
		</Card>
	{:else}
		<Card><p class="text-sm text-muted-foreground">{m.common_loading()}</p></Card>
	{/if}
</div>
