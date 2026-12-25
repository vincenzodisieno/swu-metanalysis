<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { Slot } from '$lib/deck-comparison';
	import { decimal } from '$lib/figures';

	/** How many copies the main deck has at each cost, every cost in between included. */
	let { slots }: { slots: Slot[] } = $props();

	const curve = $derived.by(() => {
		const counts: number[] = [];
		for (const slot of slots) {
			const cost = slot.card?.cost ?? null;
			if (cost === null) continue;
			counts[cost] = (counts[cost] ?? 0) + slot.quantity;
		}
		// From one, unless something is free: the gaps are part of the shape.
		const first = counts[0] ? 0 : 1;
		const bars: { cost: number; count: number }[] = [];
		for (let cost = first; cost < counts.length; cost++) {
			bars.push({ cost, count: counts[cost] ?? 0 });
		}
		return bars;
	});
	const peak = $derived(Math.max(1, ...curve.map((bar) => bar.count)));

	const average = $derived.by(() => {
		let copies = 0;
		let total = 0;
		for (const { cost, count } of curve) {
			copies += count;
			total += cost * count;
		}
		return copies === 0 ? null : total / copies;
	});
</script>

{#if curve.length > 0}
	<div class="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
		<div class="flex items-baseline justify-between gap-2 text-[0.8125rem] text-muted-foreground">
			<h3 class="font-medium">{m.deck_curve()}</h3>
			{#if average !== null}
				<span class="tabular-nums">{m.deck_curve_average({ average: decimal(average) })}</span>
			{/if}
		</div>
		<ol class="flex h-24 items-end gap-1">
			{#each curve as bar (bar.cost)}
				<li class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5">
					<span class="text-xs text-muted-foreground tabular-nums">{bar.count || ''}</span>
					<span
						class="w-full rounded-sm {bar.count ? 'bg-primary' : 'bg-muted'}"
						style="height: {Math.max(2, (bar.count / peak) * 56)}px"
					></span>
					<span class="text-xs font-medium tabular-nums">{bar.cost}</span>
				</li>
			{/each}
		</ol>
	</div>
{/if}
