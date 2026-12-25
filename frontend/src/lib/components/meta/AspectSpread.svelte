<script lang="ts">
	import { aspectDot } from '$lib/aspects';
	import { m } from '$lib/paraglide/messages';
	import { decimal } from '$lib/figures';

	interface Props {
		/**
		 * One entry per card, with the copies it is worth. Whole copies for a
		 * single list; the average of the archetype's lists for an archetype, which
		 * is why this is a number rather than a count.
		 */
		items: { aspects: string[]; copies: number }[];
		/** Said once where the numbers are the archetype's rather than one list's. */
		note?: string;
	}

	let { items, note }: Props = $props();

	/**
	 * How likely each aspect is among the cards left in the deck.
	 *
	 * A card with two aspects is counted under both, so the shares add up past a
	 * hundred: the question this answers is "does the card I am about to name have
	 * this aspect", which is asked one aspect at a time, not "which of the four is
	 * it". Naming either half of a two-aspect card is right.
	 *
	 * Copies and not titles, because three copies are three chances of it being
	 * the card that turns up.
	 */
	const spread = $derived.by(() => {
		let total = 0;
		let neutral = 0;
		const byAspect: Record<string, number> = {};

		for (const item of items) {
			total += item.copies;
			if (item.aspects.length === 0) {
				neutral += item.copies;
				continue;
			}
			for (const aspect of item.aspects) {
				byAspect[aspect] = (byAspect[aspect] ?? 0) + item.copies;
			}
		}

		const rows = Object.entries(byAspect)
			.map(([aspect, copies]) => ({ aspect, copies }))
			.sort((a, b) => b.copies - a.copies || a.aspect.localeCompare(b.aspect));

		return { total, neutral, rows, best: rows[0] ?? null };
	});

	const share = (copies: number) => (spread.total > 0 ? (copies / spread.total) * 100 : 0);

	/** Whole copies read as whole; an archetype's average keeps one decimal. */
	const copies = (value: number) => (Number.isInteger(value) ? String(value) : decimal(value));
</script>

{#if spread.total > 0}
	<div class="flex flex-col gap-2">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="text-sm font-medium">{m.aspects_spread_title()}</h2>
			{#if spread.best}
				<span class="text-xs text-muted-foreground">
					{m.aspects_spread_best({
						aspect: spread.best.aspect,
						percent: Math.round(share(spread.best.copies))
					})}
				</span>
			{/if}
		</div>

		<ul class="flex flex-col gap-1">
			{#each spread.rows as row (row.aspect)}
				<li class="flex items-center gap-2 text-sm">
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"></span>
					<span class="w-24 shrink-0 truncate">{row.aspect}</span>
					<!-- The bar is the number seen sideways, not decoration: four numbers
						 in a column are compared by reading, four bars by looking. -->
					<span class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
						<span
							class="block h-full rounded-full {aspectDot(row.aspect)}"
							style="width: {Math.min(100, share(row.copies))}%"
						></span>
					</span>
					<span class="w-12 shrink-0 text-right tabular-nums">
						{Math.round(share(row.copies))}%
					</span>
					<span class="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
						{copies(row.copies)}
					</span>
				</li>
			{/each}

			{#if spread.neutral > 0}
				<li class="flex items-center gap-2 text-sm text-muted-foreground">
					<span class="h-2 w-2 shrink-0 rounded-full bg-muted-foreground/40"></span>
					<span class="w-24 shrink-0 truncate">{m.aspects_spread_none()}</span>
					<span class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
						<span
							class="block h-full rounded-full bg-muted-foreground/40"
							style="width: {Math.min(100, share(spread.neutral))}%"
						></span>
					</span>
					<span class="w-12 shrink-0 text-right tabular-nums">
						{Math.round(share(spread.neutral))}%
					</span>
					<span class="w-10 shrink-0 text-right text-xs tabular-nums">
						{copies(spread.neutral)}
					</span>
				</li>
			{/if}
		</ul>

		<p class="text-xs text-muted-foreground">
			{m.aspects_spread_hint({ copies: copies(spread.total) })}
			{#if note}
				{note}
			{/if}
		</p>
	</div>
{/if}
