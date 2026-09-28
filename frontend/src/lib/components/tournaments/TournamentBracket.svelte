<script module lang="ts">
	type AnyRound = { matches: { original: boolean }[] };

	/**
	 * The rounds that are a bracket, read off their shape rather than their name.
	 *
	 * melee names the cut rounds nothing in particular - on most events they are
	 * "Round 8", "Round 9", "Round 10", indistinguishable by name from the swiss
	 * that preceded them - but a single-elimination bracket has a shape no swiss
	 * round has: the last round is one match, the one before it two, then four,
	 * each exactly half of the next. So the tail is walked backwards while that
	 * halving holds, and whatever satisfies it is the cut.
	 *
	 * An event whose last round is not a single match has no bracket to draw: it
	 * ended in swiss, or its top cut was never imported.
	 */
	export function bracketRounds<T extends AnyRound>(rounds: T[]): T[] {
		const counts = rounds.map((round) => round.matches.filter((match) => match.original).length);
		const last = counts.length - 1;
		if (last < 0 || counts[last] !== 1) return [];

		let first = last;
		while (first > 0 && counts[first - 1] === counts[first] * 2) first -= 1;

		// One match on its own is a final nobody had to play for: two rounds is the
		// least that draws as a bracket.
		return last - first < 1 ? [] : rounds.slice(first, last + 1);
	}
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { aspectDot } from '$lib/aspects';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
	type Round = NonNullable<Tournament['rounds']>[number];
	type Match = Round['matches'][number];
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

{#snippet side(entry: Entry | undefined, won: boolean, score: string | null)}
	<div
		class="flex min-w-0 items-center gap-2 px-2 py-1.5 {won
			? 'bg-success/10 font-medium'
			: 'text-muted-foreground'}"
	>
		{#if entry}
			<!-- Only where the deck is known: on a Limited event, and on any list
				 nobody published, the leader is the word "Unknown" and a picture
				 frame around it says less than the space it takes. -->
			{#if entry.leader !== 'Unknown'}
				<CardImage name={entry.leader} type="Leader" class="h-8 w-12 shrink-0 rounded bg-muted" />
			{/if}
			<span class="flex min-w-0 flex-1 flex-col leading-tight">
				<a
					href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
					class="min-w-0 truncate text-sm hover:underline"
					title={entry.playerName}
				>
					{entry.playerName}
				</a>
				{#if entry.leader !== 'Unknown'}
					<span class="flex min-w-0 items-center gap-1 text-xs">
						<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"></span>
						<span class="truncate" title="{entry.leader} · {entry.base}">{entry.leader}</span>
					</span>
				{/if}
			</span>
		{:else}
			<!-- A bye, or a player the standings never named: the slot is real even
				 when whoever stood in it is not. -->
			<span class="flex-1 truncate text-sm">{m.tournament_bracket_bye()}</span>
		{/if}
		{#if score}
			<span class="shrink-0 text-sm tabular-nums">{score}</span>
		{/if}
	</div>
{/snippet}

{#snippet node(match: Match)}
	{@const player = entryById.get(match.entryId ?? -1)}
	{@const opponent = entryById.get(match.opponentEntryId ?? -1)}
	<div class="w-64 shrink-0 divide-y divide-border overflow-hidden rounded-lg border border-border">
		{@render side(player, match.winner === 'player', String(match.wins))}
		{@render side(opponent, match.winner === 'opponent', String(match.losses))}
	</div>
{/snippet}

<div class="flex flex-col gap-3">
	<p class="text-sm text-muted-foreground">{m.tournament_bracket_hint()}</p>

	<!-- The bracket scrolls inside itself rather than shrinking: three columns of
		 two names do not fit a phone at any type size that can still be read, and
		 a bracket read one column at a time is still a bracket. -->
	<div class="-mx-1 overflow-x-auto px-1 pb-2">
		<div class="flex min-w-max items-stretch gap-6">
			{#each rounds as round (round.id)}
				<div class="flex flex-col gap-2">
					<h3 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
						{round.name}
					</h3>
					<!-- Centred against the column before it, so the pairs of one round
						 sit either side of the match they feed. -->
					<div class="flex flex-1 flex-col justify-around gap-4">
						{#each realMatches(round) as match (match.id)}
							{@render node(match)}
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>
