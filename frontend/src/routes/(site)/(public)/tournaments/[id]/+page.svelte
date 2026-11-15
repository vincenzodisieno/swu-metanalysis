<script lang="ts">
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import type { CsvColumn } from '$lib/csv';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { resolve } from '$lib/paths';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { cn, formatDate } from '$lib/utils';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import Card from '$lib/components/common/Card.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import TournamentBracket, {
		bracketRounds
	} from '$lib/components/tournaments/TournamentBracket.svelte';
	import TournamentCards from '$lib/components/tournaments/TournamentCards.svelte';
	import TournamentMeta from '$lib/components/tournaments/TournamentMeta.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { PageProps } from './$types';

	type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
	type RoundData = NonNullable<Tournament['rounds']>[number];
	type Entry = Tournament['entries'][number];

	let { data }: PageProps = $props();

	/*
	 * Fetched by the server load, so the event is in the document rather than
	 * appearing a moment after it. An id that resolves to nothing is a 404 raised
	 * there, which is why there is no error state left here.
	 */
	const tournament = $derived(data.tournament);

	/** The standings as a file, in the order they finished. */
	const CSV_COLUMNS: CsvColumn<Entry>[] = [
		{ label: m.csv_rank(), value: (entry) => entry.rank },
		{ label: m.csv_player(), value: (entry) => entry.playerName },
		{ label: m.csv_wins(), value: (entry) => entry.record?.wins },
		{ label: m.csv_losses(), value: (entry) => entry.record?.losses },
		{ label: m.csv_draws(), value: (entry) => entry.record?.draws },
		{ label: m.csv_leader(), value: (entry) => entry.leader },
		{ label: m.csv_base(), value: (entry) => entry.base },
		{ label: m.csv_aspect(), value: (entry) => entry.aspect }
	];
	let active = $state('standings');

	/**
	 * Which round was open, kept in the history entry.
	 *
	 * Opening a decklist and coming back otherwise dropped the reader on the
	 * standings, several clicks from the round they were reading - and the round
	 * is the only thing that says which decklist they had just looked at.
	 */
	export const snapshot = {
		capture: () => active,
		restore: (value: string) => (active = value)
	};

	// A match names two entries by id; the entry is where the player, archetype
	// and decklist actually live, so the row looks them up here rather than the
	// API sending the same names on every match of the event.
	const entryById = $derived(new Map((tournament?.entries ?? []).map((e) => [e.id, e])));

	/** Wherever an archetype is named, it is a way into the page that ranks it. */
	function archetypeHref(deck: { leader: string; base: string }): string {
		return archetypePath(deck.leader, deck.base);
	}

	/**
	 * The rounds that are a top cut, or none; see bracketRounds.
	 *
	 * An event that ended in swiss has no bracket, and a tab that opens on
	 * "nothing to draw" is worse than a tab that is not there.
	 */
	const bracket = $derived(bracketRounds(tournament?.rounds ?? []));

	/*
	 * The event's own answers to the questions the meta pages answer for a
	 * season, then the record: what the room played, how the archetypes in it did
	 * against each other, what it brought that the format does not, and the cut.
	 * The standings and the round-by-round stay first because they are what
	 * somebody who was there is looking for.
	 */
	const tabs = $derived(
		tournament
			? [
					{ id: 'standings', label: m.tournaments_leaderboard() },
					{ id: 'meta', label: m.tournament_tab_meta() },
					{ id: 'cards', label: m.tournament_tab_cards() },
					...(bracket.length > 0 ? [{ id: 'bracket', label: m.tournament_tab_bracket() }] : []),
					...(tournament.rounds ?? []).map((round) => ({ id: String(round.id), label: round.name }))
				]
			: []
	);

	$effect(() => {
		cardArtState.load();
	});
</script>

{#snippet side(entry: Entry | undefined, won: boolean, drew: boolean, align: 'start' | 'end')}
	{@const name = entry?.playerName ?? 'BYE'}
	{@const leader = entry?.leader ?? 'Unknown'}
	{@const base = entry?.base ?? 'Unknown'}
	{@const aspect = entry?.aspect ?? null}
	<!-- Stacked (image above name) on a phone, where the column is too narrow
		 for image-beside-text to fit without the name running into the score
		 column next to it; side by side from sm up, where there is room, with
		 the two card images framing the score instead of both hugging the left
		 edge of the row. -->
	<div
		class={cn(
			'flex flex-col items-center gap-1 text-center',
			align === 'end' ? 'sm:flex-row-reverse sm:text-right' : 'sm:flex-row',
			'sm:items-center sm:gap-2.5 sm:text-left'
		)}
	>
		<!-- Leader and base together, never the leader alone: two decks on the same
			 leader can be different archetypes, and which one a pairing was against
			 is the whole point of reading a round. The base art rides along from sm
			 up, where the column is wide enough for two thumbnails. -->
		<div class="flex shrink-0 items-center gap-1">
			<CardImage name={leader} type="Leader" class="h-14 w-21 shrink-0 bg-muted" />
			<CardImage
				name={base}
				type="Base"
				class="hidden h-14 w-21 shrink-0 sm:flex"
				tint={aspectSurface(aspect)}
			/>
		</div>
		<div class="flex min-w-0 flex-col items-center {align === 'end' ? 'sm:items-end' : ''}">
			<!-- The name is the way to the player's own page, here as in the
				 standings above: a pairing is the one place a reader meets an
				 opponent they might want to look up. A bye has no player to open. -->
			{#snippet playerName()}
				<span
					class="block max-w-24 truncate sm:max-w-40 {won
						? 'font-semibold text-success'
						: drew
							? ''
							: 'text-muted-foreground'}"
					title={name}
				>
					{name}
				</span>
			{/snippet}
			{#if entry}
				<a
					href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
					class="min-w-0 hover:underline"
				>
					{@render playerName()}
				</a>
			{:else}
				{@render playerName()}
			{/if}
			{#snippet archetype()}
				<span class="block max-w-24 truncate sm:max-w-40" title={leader}>{leader}</span>
				<span
					class="flex max-w-24 items-center gap-1.5 sm:max-w-40 {align === 'end'
						? 'sm:flex-row-reverse'
						: ''}"
					title={base}
				>
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(aspect)}"></span>
					<span class="truncate">{base}</span>
				</span>
			{/snippet}
			{#if entry && entry.cardCount > 0}
				<a
					class="flex min-w-0 flex-col items-center text-xs text-primary hover:underline {align ===
					'end'
						? 'sm:items-end'
						: ''}"
					href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
				>
					{@render archetype()}
				</a>
			{:else}
				<span
					class="flex min-w-0 flex-col items-center text-xs text-muted-foreground {align === 'end'
						? 'sm:items-end'
						: ''}"
				>
					{@render archetype()}
				</span>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet roundTable(round: RoundData)}
	{#if round.matches && round.matches.length > 0}
		<div class="-mx-1 overflow-x-auto">
			<table class="w-full table-fixed text-left text-sm">
				<thead class="border-b border-border text-muted-foreground">
					<tr>
						<th class="w-[42%] py-2 pr-3 font-medium">{m.matches_column_player()}</th>
						<th class="w-24 border-x border-border px-3 py-2 text-center font-medium">
							{m.matches_column_score()}
						</th>
						<th class="w-[42%] py-2 pl-3 text-right font-medium">
							{m.matches_column_opponent()}
						</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border">
					{#each round.matches as match (match.id)}
						{@const drew = match.winner === 'draw'}
						{@const playerWon = match.winner === 'player'}
						{@const opponentWon = match.winner === 'opponent'}
						<tr>
							<td class="py-2 pr-3 pl-2 {playerWon ? 'bg-success/10' : ''}">
								{@render side(entryById.get(match.entryId ?? -1), playerWon, drew, 'start')}
							</td>
							<td
								class="border-x border-border px-3 py-2 text-center whitespace-nowrap tabular-nums"
							>
								<div class="flex flex-col items-center gap-1">
									<span>{match.wins}-{match.losses}-{match.draws}</span>
									{#if drew}
										<Badge variant="warning">{m.matches_draw()}</Badge>
									{/if}
								</div>
							</td>
							<td class="py-2 pr-2 pl-3 {opponentWon ? 'bg-success/10' : ''}">
								{@render side(entryById.get(match.opponentEntryId ?? -1), opponentWon, drew, 'end')}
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

<div class="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6">
	<PageTitle
		title={m.tournaments_detail_title()}
		back={resolve('/tournaments')}
		backLabel={m.tournaments_back()}
	/>

	<Card>
		{#if tournament}
			<dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_column_date()}</dt>
					<dd>{formatDate(tournament.date)}</dd>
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
					<dd class="flex min-w-0 items-center gap-1.5">
						<CountryFlag country={tournament.country} />
						<span class="truncate">{tournament.country}</span>
					</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_location()}</dt>
					<!-- The venue line ends in the same country, so it carries the same
						 flag rather than making the eye jump back up a row for it. -->
					<dd class="flex min-w-0 items-center gap-1.5">
						<CountryFlag country={tournament.country} />
						<span class="truncate">{tournament.location}</span>
					</dd>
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
				<!-- Beside the venue rather than below the standings: reaching whoever
					 ran an event from its result is the common direction, and looking one
					 up by name is not. Absent on events imported before organizers were
					 recorded, which the backfill fills in. -->
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.tournaments_organizer()}</dt>
					<dd class="min-w-0 truncate">
						{#if tournament.organizer}
							<a
								class="text-primary hover:underline"
								href={resolve('/(site)/(public)/organizers/[id]', {
									id: String(tournament.organizer.id)
								})}
							>
								{tournament.organizer.name}
							</a>
						{:else}
							<span class="text-muted-foreground">—</span>
						{/if}
					</dd>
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
		{/if}
	</Card>

	{#if tournament}
		<div class="flex min-w-0 flex-col gap-4">
			<Tabs {tabs} {active} onChange={(next) => (active = next)} />

			<Card class="min-w-0">
				{#if active === 'standings'}
					{#if tournament.entries.length > 0}
						{#if !tournament.finished}
							<div class="mb-3 flex flex-col gap-1">
								<InProgress class="text-sm font-medium" />
								<p class="text-xs text-muted-foreground">
									{m.tournaments_leaderboard_provisional()}
								</p>
							</div>
						{/if}
						<div class="mb-2 flex justify-end">
							<CsvButton
								filename={`tournament-${tournament.id}-standings`}
								columns={CSV_COLUMNS}
								rows={tournament.entries}
							/>
						</div>
						<!-- Vertical rules as well as horizontal ones: a standings table is
											 read across a row as often as down a column. -->
						<div class="-mx-1 overflow-x-auto">
							<table
								class="w-full text-left text-sm [&_td:not(:last-child)]:border-r [&_td:not(:last-child)]:border-border/60 [&_th:not(:last-child)]:border-r [&_th:not(:last-child)]:border-border/60"
							>
								<thead class="border-b border-border text-muted-foreground">
									<tr>
										<th class="px-2 py-2 font-medium">{m.tournaments_rank()}</th>
										<th class="px-3 py-2 font-medium">{m.tournaments_player()}</th>
										<th class="px-3 py-2 font-medium whitespace-nowrap">
											{m.tournaments_record()}
										</th>
										<th class="px-3 py-2 font-medium">{m.tournaments_leader()}</th>
										<th class="hidden px-3 py-2 font-medium sm:table-cell">
											{m.tournaments_base()}
										</th>
										<th class="px-3 py-2 font-medium">{m.deck_main()}</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-border">
									{#each tournament.entries as entry (entry.id)}
										<tr>
											<td class="px-2 py-2 tabular-nums">{entry.rank ?? '—'}</td>
											<td class="max-w-40 px-3 py-2">
												<a
													href={resolve('/(site)/(public)/players/[id]', {
														id: String(entry.playerId)
													})}
													class="block truncate hover:underline"
													title={entry.playerName}
												>
													{entry.playerName}
												</a>
											</td>
											<td class="px-3 py-2 whitespace-nowrap tabular-nums">
												{#if entry.record}
													<span class="text-success">{entry.record.wins}</span><span
														class="text-muted-foreground">-</span
													><span class="text-destructive">{entry.record.losses}</span><span
														class="text-muted-foreground">-{entry.record.draws}</span
													>
												{:else}
													<span class="text-muted-foreground">—</span>
												{/if}
											</td>
											<!-- Both halves of the archetype open the page that ranks it: the
												 standings are where a reader decides a deck is worth looking
												 into, and until now the only thing they could open was the list. -->
											<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypeHref() resolves the route and appends the pair as a query string -->
											<td class="px-3 py-2">
												<a
													href={archetypeHref(entry)}
													class="flex items-center gap-2 hover:underline"
												>
													<CardImage
														name={entry.leader}
														type="Leader"
														class="h-16 w-24 shrink-0 bg-muted"
													/>
													<span class="flex min-w-0 flex-col">
														<span class="block max-w-72 truncate" title={entry.leader}>
															{entry.leader}
														</span>
														<!-- The base column is hidden on phones, so it rides along here. -->
														<span
															class="flex items-center gap-1.5 text-xs text-muted-foreground sm:hidden"
														>
															<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"
															></span>
															<span class="truncate">{entry.base}</span>
														</span>
													</span>
												</a>
											</td>
											<td class="hidden px-3 py-2 sm:table-cell">
												<a
													href={archetypeHref(entry)}
													class="flex items-center gap-2 hover:underline"
												>
													<CardImage
														name={entry.base}
														type="Base"
														class="h-16 w-24 shrink-0"
														tint={aspectSurface(entry.aspect)}
													/>
													<span class="flex min-w-0 items-center gap-1.5">
														<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"
														></span>
														<span class="truncate" title={entry.base}>{entry.base}</span>
													</span>
												</a>
											</td>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
											<td class="px-3 py-2">
												{#if entry.cardCount > 0}
													<a
														class="inline-flex items-center gap-1 whitespace-nowrap text-primary hover:underline"
														href={resolve('/(site)/(public)/entries/[id]', {
															id: String(entry.id)
														})}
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
				{:else if active === 'meta'}
					<TournamentMeta tournamentId={tournament.id} />
				{:else if active === 'cards'}
					<TournamentCards tournamentId={tournament.id} />
				{:else if active === 'bracket'}
					<TournamentBracket rounds={bracket} entries={tournament.entries} />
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
