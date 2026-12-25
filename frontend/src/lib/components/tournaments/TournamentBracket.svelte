<script module lang="ts">
	import { bracketStart } from '$shared/bracket';

	type AnyRound = {
		matches: {
			original: boolean;
			entryId: number | null;
			opponentEntryId: number | null;
			winner: string;
		}[];
	};

	/**
	 * The rounds that are a bracket, by the same rule the import ranks the cut
	 * with; see bracketStart. An event whose last round is not a single match has
	 * no bracket to draw: it ended in swiss, or its top cut was never imported.
	 */
	export function bracketRounds<T extends AnyRound>(rounds: T[]): T[] {
		const start = bracketStart(
			rounds.map((round) =>
				round.matches
					.filter((match) => match.original)
					.map((match) => ({
						players: [match.entryId, match.opponentEntryId] as [number | null, number | null],
						winner:
							match.winner === 'player'
								? match.entryId
								: match.winner === 'opponent'
									? match.opponentEntryId
									: null
					}))
			)
		);

		return start === null ? [] : rounds.slice(start);
	}
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { leaderParts } from '$lib/archetype';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
	type Round = NonNullable<Tournament['rounds']>[number];
	type Entry = Tournament['entries'][number];

	interface Props {
		rounds: Round[];
		entries: Entry[];
	}

	let { rounds, entries }: Props = $props();

	const entryById = $derived(new Map(entries.map((entry) => [entry.id, entry])));

	/** One row per real match: every match is stored twice, once from each side. */
	const realMatches = (round: Round) => round.matches.filter((match) => match.original);
</script>

{#snippet side(entry: Entry | undefined, won: boolean, score: number)}
	<div
		class="flex min-w-0 items-center gap-2.5 px-2.5 py-1.5 {won
			? 'bg-success/10'
			: 'text-muted-foreground'}"
	>
		{#if entry}
			<!-- Only where the deck is known: on a Limited event, and on any list nobody
				 published, the leader is the word "Unknown". -->
			{#if entry.leader !== 'Unknown'}
				<DeckName
					leader={entry.leader}
					base={entry.base}
					aspect={entry.aspect}
					text={false}
					class="shrink-0"
				/>
			{/if}
			<span class="flex min-w-0 flex-1 flex-col leading-tight">
				<a
					href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
					class="min-w-0 truncate text-sm hover:underline {won ? 'font-semibold' : ''}"
					title={entry.playerName}
				>
					{entry.playerName}
				</a>
				{#if entry.leader !== 'Unknown'}
					<span
						class="truncate text-xs text-muted-foreground"
						title="{entry.leader} · {entry.base}"
					>
						{leaderParts(entry.leader).character} · {entry.base}
					</span>
				{/if}
			</span>
		{:else}
			<!-- A bye, or a player the standings never named: the slot is real even
				 when whoever stood in it is not. -->
			<span class="flex-1 truncate text-sm">{m.tournament_bracket_bye()}</span>
		{/if}
		<span class="shrink-0 font-semibold tabular-nums">{score}</span>
	</div>
{/snippet}

<!-- The bracket scrolls inside itself rather than shrinking: three columns of two names
	 do not fit a phone at any size that can still be read, and a bracket read one column
	 at a time is still a bracket. -->
<div class="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
	<div class="flex min-w-max items-stretch gap-6">
		{#each rounds as round (round.id)}
			<div class="flex flex-col gap-2">
				<h3 class="text-[0.8125rem] font-medium text-muted-foreground">{round.name}</h3>
				<!-- Centred against the column before it, so the pairs of one round sit either
					 side of the match they feed. -->
				<div class="flex flex-1 flex-col justify-around gap-4">
					{#each realMatches(round) as match (match.id)}
						<div
							class="w-68 shrink-0 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card"
						>
							{@render side(
								entryById.get(match.entryId ?? -1),
								match.winner === 'player',
								match.wins
							)}
							{@render side(
								entryById.get(match.opponentEntryId ?? -1),
								match.winner === 'opponent',
								match.losses
							)}
						</div>
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>
