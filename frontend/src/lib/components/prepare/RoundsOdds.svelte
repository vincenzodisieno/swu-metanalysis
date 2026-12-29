<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { atLeast, averageWins, winDistribution } from '$lib/rounds';
	import Select from '$lib/components/common/Select.svelte';
	import { decimal, percent } from '$lib/figures';

	/**
	 * A win rate as a day of Swiss: 55% of the games means little until it is "five matches
	 * or more, two times in five".
	 */
	let { winPercentage }: { winPercentage: number } = $props();

	let rounds = $state(7);
	const ROUNDS = [4, 5, 6, 7, 8, 9, 10, 11, 12];

	const chances = $derived(winDistribution(winPercentage, rounds));
	const peak = $derived(Math.max(...chances));
	/** Two losses is what still makes the cut at most events of this length. */
	const target = $derived(Math.max(1, rounds - 2));
	const reach = $derived(atLeast(chances, target) * 100);
</script>

<div class="flex flex-col gap-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-sm">
			{m.rounds_sentence({
				wins: target,
				losses: rounds - target,
				chance: decimal(reach, 0),
				average: decimal(averageWins(chances))
			})}
		</p>
		<Select
			label={m.rounds_label()}
			options={ROUNDS.map((count) => ({ value: String(count), label: String(count) }))}
			value={String(rounds)}
			onchange={(value) => (rounds = Number(value))}
		/>
	</div>
	<ol class="flex h-24 items-end gap-1" aria-label={m.rounds_chart_label()}>
		{#each chances as chance, wins (wins)}
			<li class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
				<span class="text-xs text-muted-foreground tabular-nums">{percent(chance * 100, 0)}</span>
				<span
					class="w-full rounded-sm {wins >= target ? 'bg-success' : 'bg-muted-foreground/40'}"
					style="height: {Math.max(2, (chance / peak) * 52)}px"
				></span>
				<span class="text-xs font-medium tabular-nums">{wins}-{rounds - wins}</span>
			</li>
		{/each}
	</ol>
</div>
