<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Sparkline from '$lib/components/common/Sparkline.svelte';
	import type { Mover, Movers } from '$lib/movers';
	import { percent, signed } from '$lib/figures';

	/** Who gained and who lost share, with the weeks behind the figure drawn beside it. */
	interface Props {
		movers: Movers;
		loading?: boolean;
		/** Rows for each direction. */
		limit?: number;
	}

	let { movers, loading = false, limit = 4 }: Props = $props();

	const none = $derived(movers.rising.length === 0 && movers.falling.length === 0);
</script>

{#snippet rows(title: string, moves: Mover[], tone: string)}
	{#if moves.length > 0}
		<div class="bg-muted px-3 py-1.5 text-[0.8125rem] font-medium text-muted-foreground">
			{title}
		</div>
		<ul class="divide-y divide-border/60">
			{#each moves.slice(0, limit) as move (`${move.leader}|${move.base}`)}
				<li>
					<a
						href={archetypePath(move.leader, move.base)}
						class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
					>
						<DeckName leader={move.leader} base={move.base} aspect={move.aspect} class="flex-1" />
						<Sparkline values={move.shares} class="hidden text-muted-foreground sm:block" />
						<span class="w-12 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
							{percent(move.now)}
						</span>
						<span class="w-12 shrink-0 text-right font-semibold tabular-nums {tone}">
							{signed(move.delta)}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div class="overflow-hidden rounded-lg border border-border bg-card">
	{#if loading}
		{#each { length: limit * 2 }, row (row)}
			<div class="px-3 py-1.5"><Skeleton class="h-9 w-full" /></div>
		{/each}
	{:else if none}
		<p class="px-3 py-6 text-sm text-muted-foreground">{m.dashboard_movers_empty()}</p>
	{:else}
		{@render rows(m.dashboard_rising(), movers.rising, 'text-success')}
		{@render rows(m.dashboard_falling(), movers.falling, 'text-destructive')}
	{/if}
</div>
