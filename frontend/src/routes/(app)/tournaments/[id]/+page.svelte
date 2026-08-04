<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
	type RoundData = NonNullable<Tournament['rounds']>[number];
	type MatchDeck = NonNullable<RoundData['matches']>[number]['playerDeck'];

	const id = Number(page.params.id);

	let tournament = $state<Tournament | null>(null);
	let loadError = $state(false);
	let active = $state('leaderboard');

	const tabs = $derived(
		tournament
			? [
					{ id: 'leaderboard', label: m.tournaments_leaderboard() },
					...(tournament.rounds ?? []).map((round) => ({ id: String(round.id), label: round.name }))
				]
			: []
	);

	$effect(() => {
		cardArtState.load();
		api
			.request('tournaments.tournaments.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = true;
					return;
				}
				tournament = result.data;
			});
	});
</script>

{#snippet side(
	name: string,
	leader: string,
	base: string,
	deck: MatchDeck,
	won: boolean,
	drew: boolean
)}
	<div class="flex items-center gap-2.5">
		<CardImage name={leader} class="h-14 w-20 shrink-0 bg-muted" />
		<div class="flex flex-col">
			<span class={won ? 'font-semibold text-success' : drew ? '' : 'text-muted-foreground'}>
				{name}
			</span>
			{#if deck && deck.mainDeck.length > 0}
				<a
					class="flex items-center gap-1 text-left text-xs text-primary hover:underline"
					href={resolve('/(app)/decks/[id]', { id: String(deck.id) })}
				>
					{leader} / {base}
				</a>
			{:else}
				<span class="text-xs text-muted-foreground">{leader} / {base}</span>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet roundTable(round: RoundData)}
	{#if round.matches && round.matches.length > 0}
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-border text-muted-foreground">
					<tr>
						<th class="py-2 pr-4 font-medium">{m.matches_column_player()}</th>
						<th class="py-2 pr-4 font-medium">{m.matches_column_opponent()}</th>
						<th class="py-2 font-medium">{m.matches_column_score()}</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border">
					{#each round.matches as match (match.id)}
						{@const drew = match.winner === 'draw'}
						{@const playerWon = match.winner === 'player'}
						{@const opponentWon = match.winner === 'opponent'}
						<tr>
							<td class="rounded-l py-2 pr-4 pl-2 {playerWon ? 'bg-success/10' : ''}">
								{@render side(
									match.playerName ?? 'BYE',
									match.playerLeader,
									match.playerBase,
									match.playerDeck,
									playerWon,
									drew
								)}
							</td>
							<td class="py-2 pr-4 pl-2 {opponentWon ? 'bg-success/10' : ''}">
								{@render side(
									match.opponentName ?? 'BYE',
									match.opponentLeader,
									match.opponentBase,
									match.opponentDeck,
									opponentWon,
									drew
								)}
							</td>
							<td class="py-2 whitespace-nowrap">
								{match.wins}-{match.losses}-{match.draws}
								{#if drew}
									<Badge variant="warning" class="ml-1">{m.matches_draw()}</Badge>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
	{/if}
{/snippet}

<div class="mx-auto flex max-w-3xl flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.tournaments_detail_title()}</h1>

	<Card>
		{#if loadError}
			<p class="text-sm text-destructive">{m.common_error_loading()}</p>
		{:else if tournament}
			<dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_date()}</dt>
					<dd>{tournament.date?.slice(0, 10) ?? '—'}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_type()}</dt>
					<dd>{tournament.type}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_format()}</dt>
					<dd><FormatBadge format={tournament.format} /></dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_country()}</dt>
					<dd>{tournament.country}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_location()}</dt>
					<dd>{tournament.location}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_players()}</dt>
					<dd>{tournament.players}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_set()}</dt>
					<dd><code class="text-xs">{tournament.set}</code></dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_structure()}</dt>
					<dd>{tournament.structure}</dd>
				</div>
				<div class="flex justify-between gap-4 sm:col-span-2">
					<dt class="text-muted-foreground">{m.tournaments_melee_link()}</dt>
					<dd class="truncate">
						<!-- eslint-disable svelte/no-navigation-without-resolve -- external melee.gg URL -->
						<a
							class="inline-flex items-center gap-1 text-primary hover:underline"
							href={tournament.meleeLink}
							target="_blank"
							rel="noreferrer"
						>
							{tournament.meleeLink}
							<ExternalLink class="size-3.5 shrink-0" aria-hidden="true" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</dd>
				</div>
			</dl>
		{:else}
			<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
		{/if}
	</Card>

	{#if tournament}
		<div class="flex flex-col gap-4">
			<Tabs {tabs} {active} onChange={(next) => (active = next)} />

			<Card>
				{#if active === 'leaderboard'}
					{#if tournament.leaderboard.length > 0}
						<div class="overflow-x-auto">
							<table class="w-full text-left text-sm">
								<thead class="border-b border-border text-muted-foreground">
									<tr>
										<th class="py-2 pr-4 font-medium">{m.tournaments_rank()}</th>
										<th class="py-2 pr-4 font-medium">{m.tournaments_player()}</th>
										<th class="py-2 pr-4 font-medium">{m.tournaments_leader()}</th>
										<th class="py-2 pr-4 font-medium">{m.tournaments_base()}</th>
										<th class="py-2 font-medium">{m.deck_main()}</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-border">
									{#each tournament.leaderboard as entry (entry.rank)}
										<tr>
											<td class="py-2 pr-4 tabular-nums">{entry.rank}</td>
											<td class="py-2 pr-4">{entry.playerName}</td>
											<td class="py-2 pr-4">
												<div class="flex items-center gap-2">
													<CardImage name={entry.leader} class="h-14 w-20 shrink-0 bg-muted" />
													{entry.leader}
												</div>
											</td>
											<td class="py-2 pr-4">
												<span class="flex items-center gap-1.5">
													<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.base)}"
													></span>
													{entry.base}
												</span>
											</td>
											<td class="py-2">
												{#if entry.deckId}
													<a
														class="inline-flex items-center gap-1 whitespace-nowrap text-primary hover:underline"
														href={resolve('/(app)/decks/[id]', { id: String(entry.deckId) })}
													>
														{m.deck_view()}
														<ChevronRight class="size-3.5 shrink-0" aria-hidden="true" />
													</a>
												{:else}
													<span class="text-muted-foreground">&mdash;</span>
												{/if}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
					{/if}
				{:else}
					{#each tournament.rounds ?? [] as round (round.id)}
						{#if active === String(round.id)}
							{@render roundTable(round)}
						{/if}
					{/each}
				{/if}
			</Card>
		</div>
	{/if}
</div>
