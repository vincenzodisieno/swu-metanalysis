<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { leaderParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { matchesSearch } from '$lib/search';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import SearchField from '$lib/components/common/SearchField.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
	type Round = NonNullable<Tournament['rounds']>[number];
	type Match = Round['matches'][number];
	type Entry = Tournament['entries'][number];

	/** One round's pairings: who beat whom, and with what. */
	interface Props {
		rounds: Round[];
		entries: Entry[];
		/** The rounds at the end that are the top cut, which has a view of its own. */
		bracketRounds: number;
		/** Id of the round on screen; the last one of the Swiss until the reader picks. */
		roundId: string | null;
		onround: (id: string) => void;
	}

	let { rounds, entries, bracketRounds, roundId, onround }: Props = $props();

	const opening = $derived(rounds[Math.max(0, rounds.length - 1 - bracketRounds)]);
	const round = $derived(rounds.find((candidate) => String(candidate.id) === roundId) ?? opening);

	/** A match names two entries by id; who they are is only written on the entry. */
	const entryById = $derived(new Map(entries.map((entry) => [entry.id, entry])));
	const playerOf = (match: Match) => entryById.get(match.entryId ?? -1);
	const opponentOf = (match: Match) => entryById.get(match.opponentEntryId ?? -1);

	let search = $state('');
	let showAll = $state(false);
	const ROWS = 30;

	const textOf = (entry: Entry | undefined) =>
		entry ? `${entry.playerName} ${entry.leader} ${entry.base}` : '';
	const found = $derived(
		(round?.matches ?? []).filter(
			(match) =>
				matchesSearch(textOf(playerOf(match)), search) ||
				matchesSearch(textOf(opponentOf(match)), search)
		)
	);
	const shown = $derived(showAll || search ? found : found.slice(0, ROWS));

	const scoreOf = (match: Match) =>
		`${match.wins}-${match.losses}${match.draws > 0 ? `-${match.draws}` : ''}`;
</script>

{#snippet side(entry: Entry | undefined, won: boolean, mirrored: boolean)}
	<div
		class="flex min-w-0 items-center gap-2.5 px-2.5 py-1.5 {won
			? 'bg-success/10'
			: 'text-muted-foreground'} {mirrored ? 'flex-row-reverse text-right' : ''}"
	>
		{#if entry}
			{#if entry.leader !== 'Unknown'}
				<DeckName
					leader={entry.leader}
					base={entry.base}
					aspect={entry.aspect}
					text={false}
					class="shrink-0"
				/>
			{/if}
			<span class="flex min-w-0 flex-col leading-tight">
				<a
					href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
					class="truncate text-sm hover:underline {won ? 'font-semibold' : ''}"
					title={entry.playerName}
				>
					{entry.playerName}
				</a>
				{#if entry.leader !== 'Unknown'}
					<a
						href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
						class="flex min-w-0 items-center gap-1 text-xs text-muted-foreground hover:underline {mirrored
							? 'flex-row-reverse'
							: ''}"
						title="{entry.leader} · {entry.base}"
					>
						<span class="size-1.5 shrink-0 rounded-full {aspectDot(entry.aspect)}"></span>
						<span class="truncate">
							{leaderParts(entry.leader).character}<span class="max-sm:hidden">
								· {entry.base}</span
							>
						</span>
					</a>
				{/if}
			</span>
		{:else}
			<span class="text-sm">{m.tournament_bracket_bye()}</span>
		{/if}
	</div>
{/snippet}

{#if round}
	<div class="flex flex-wrap items-center gap-2">
		<Select
			label={m.tournament_round()}
			options={rounds.map((candidate) => ({ value: String(candidate.id), label: candidate.name }))}
			value={String(round.id)}
			onchange={(value) => {
				onround(value);
				showAll = false;
			}}
		/>
		<SearchField bind:value={search} placeholder={m.tournament_find()} />
	</div>

	<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each shown as match (match.id)}
			<li class="grid grid-cols-[minmax(0,1fr)_3.75rem_minmax(0,1fr)] items-stretch">
				{@render side(playerOf(match), match.winner === 'player', false)}
				<span class="flex flex-col items-center justify-center text-sm font-semibold tabular-nums">
					{scoreOf(match)}
					{#if match.winner === 'draw'}
						<span class="text-xs font-normal text-warning">{m.matches_draw()}</span>
					{/if}
				</span>
				{@render side(opponentOf(match), match.winner === 'opponent', true)}
			</li>
		{:else}
			<li class="px-3 py-6 text-sm text-muted-foreground">{m.common_no_results()}</li>
		{/each}
	</ul>

	{#if shown.length < found.length}
		<div>
			<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
				{m.tournament_show_all_matches({ count: found.length })}
			</Button>
		</div>
	{/if}
{/if}
