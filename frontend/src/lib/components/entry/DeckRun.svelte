<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { leaderParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { Entry } from '$lib/deck-comparison';

	/** The event as this deck lived it: round by round, against whom and how it went. */
	let { entry }: { entry: Entry } = $props();

	type Result = Entry['run'][number]['result'];

	const RESULT: Record<Result, { tone: string; label: string }> = {
		win: { tone: 'bg-success/15 text-success', label: m.deck_run_win() },
		loss: { tone: 'bg-destructive/15 text-destructive', label: m.deck_run_loss() },
		draw: { tone: 'bg-muted text-muted-foreground', label: m.deck_run_draw() }
	};
</script>

<section class="flex flex-col gap-2">
	<div class="flex items-baseline justify-between gap-3">
		<h2 class="font-display text-lg font-semibold">{m.deck_run()}</h2>
		<span class="text-sm text-muted-foreground tabular-nums">
			{m.deck_run_record({
				wins: entry.record.wins,
				losses: entry.record.losses,
				draws: entry.record.draws
			})}
		</span>
	</div>
	<ol class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each entry.run as match, index (index)}
			<li class="flex items-center gap-2.5 px-3 py-1.5">
				<span
					class="flex size-6 shrink-0 items-center justify-center rounded text-xs font-semibold {RESULT[
						match.result
					].tone}"
				>
					{RESULT[match.result].label}
				</span>
				{#if match.opponent}
					{@const { leader, base, aspect } = match.opponent}
					{#if leader !== 'Unknown'}
						<DeckName {leader} {base} {aspect} text={false} size="sm" class="shrink-0" />
					{/if}
					<a
						class="flex min-w-0 flex-1 flex-col leading-tight hover:underline"
						href={resolve('/(site)/(public)/entries/[id]', { id: String(match.opponent.entryId) })}
						title="{match.opponent.playerName}: {leader} · {base}"
					>
						<span class="truncate text-sm font-medium">{match.opponent.playerName}</span>
						{#if leader !== 'Unknown'}
							<span class="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
								<span class="size-1.5 shrink-0 rounded-full {aspectDot(aspect)}"></span>
								<span class="truncate">{leaderParts(leader).character} · {base}</span>
							</span>
						{/if}
					</a>
				{:else}
					<span class="flex-1 text-sm text-muted-foreground">{m.deck_run_bye()}</span>
				{/if}
				<span class="flex shrink-0 flex-col items-end leading-tight">
					<span class="text-sm font-medium tabular-nums">
						{match.wins}-{match.losses}{match.draws > 0 ? `-${match.draws}` : ''}
					</span>
					<span class="text-xs text-muted-foreground">{match.round}</span>
				</span>
			</li>
		{/each}
	</ol>
</section>
