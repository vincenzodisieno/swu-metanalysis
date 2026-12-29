<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { recordedHeatStyle } from '$lib/heat';
	import { byRecordedRate } from '$lib/matchups';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type Matchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];

	/**
	 * One deck against everybody, the opponents one actually meets first.
	 *
	 * It used to open on the best results, which were three-match wins against decks
	 * nobody plays. In the order of the field, the first screen is the tournament.
	 *
	 * The large figure is the one recorded; what to expect from it stands beside it.
	 */
	interface Props {
		matchups: Matchup[];
		/** Rows before the rest are folded away; everything when absent. */
		limit?: number;
		href?: (matchup: Matchup) => string | null;
		title?: string;
	}

	let { matchups, limit, href, title }: Props = $props();

	type Order = 'field' | 'best' | 'worst';
	let order = $state<Order>('field');
	let open = $state(false);

	const segments = $derived([
		{ id: 'field', label: m.matchups_order_field() },
		{ id: 'best', label: m.matchups_order_best() },
		{ id: 'worst', label: m.matchups_order_worst() }
	]);

	const ordered = $derived.by(() => {
		const rows = [...matchups];
		if (order !== 'field') return rows.sort(byRecordedRate(order));
		return rows.sort((a, b) => b.relevance - a.relevance || b.matches - a.matches);
	});
	const shown = $derived(limit === undefined || open ? ordered : ordered.slice(0, limit));
</script>

<div class="flex min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		{#if title}
			<h2 class="font-display text-lg font-semibold">{title}</h2>
		{/if}
		<Segmented
			label={m.common_sort_by()}
			{segments}
			value={order}
			onchange={(id) => (order = id as Order)}
		/>
	</div>

	<div class="overflow-hidden rounded-lg border border-border bg-card">
		<div
			class="flex h-9 items-center gap-3 border-b border-border bg-muted px-3 text-[0.8125rem] text-muted-foreground"
		>
			<span class="flex-1">{m.matchups_opponent()}</span>
			<span class="w-14 text-right">{m.meta_relevance_short()}</span>
			<span class="hidden w-28 text-right sm:block">{m.matchups_played()}</span>
			<span class="w-18 text-center">{m.matchups_figure_game()}</span>
		</div>
		<ul class="divide-y divide-border/60">
			{#each shown as row (row.label)}
				{@const link = href?.(row) ?? null}
				<li class="flex items-stretch gap-3 pl-3">
					<svelte:element
						this={link ? 'a' : 'span'}
						href={link ?? undefined}
						class="flex min-w-0 flex-1 items-center py-1.5 {link ? 'hover:text-primary' : ''}"
					>
						<DeckName leader={row.leader} base={row.base} aspect={row.aspect} subtitle={false} />
					</svelte:element>
					<span class="flex w-14 shrink-0 flex-col items-end justify-center tabular-nums">
						{percent(row.relevance)}
						<span class="text-xs text-muted-foreground sm:hidden">
							{row.wins}-{row.losses}{row.draws > 0 ? `-${row.draws}` : ''}
						</span>
					</span>
					<span class="hidden w-28 shrink-0 flex-col items-end justify-center tabular-nums sm:flex">
						{row.wins}-{row.losses}{row.draws > 0 ? `-${row.draws}` : ''}
						<span class="text-xs text-muted-foreground" title={m.matchups_expected_note()}>
							{m.matchups_expected_rate({ rate: decimal(row.expected, 0) })}
						</span>
					</span>
					<span
						class="flex w-21 shrink-0 items-center justify-center text-base font-semibold tabular-nums"
						style={recordedHeatStyle(row.winPercentage, row.matches)}
					>
						{percent(row.winPercentage, 0)}
					</span>
				</li>
			{:else}
				<li class="px-3 py-6 text-sm text-muted-foreground">{m.matchups_none()}</li>
			{/each}
		</ul>
		{#if shown.length < ordered.length || (limit !== undefined && open)}
			<button
				type="button"
				class="flex h-11 w-full items-center justify-center border-t border-border text-sm font-medium text-primary hover:bg-accent/50"
				onclick={() => (open = !open)}
			>
				{open ? m.common_show_less() : m.matchups_show_all({ count: ordered.length })}
			</button>
		{/if}
	</div>
</div>
