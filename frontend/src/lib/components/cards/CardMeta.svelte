<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { confidenceFloor } from '$lib/confidence';
	import { formatCount } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Meter from '$lib/components/common/Meter.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import { MAX_COPIES } from '$shared/star_wars';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent, signed } from '$lib/figures';

	/** Who plays a card, in how many copies, and how those decks do against their own kind. */
	type Report = Registry['meta.meta.card_meta']['types']['response']['data'];
	type Usage = Report['archetypes'][number];

	let { report }: { report: Report } = $props();

	const ROWS = 12;
	let showAll = $state(false);
	const shown = $derived(showAll ? report.archetypes : report.archetypes.slice(0, ROWS));
	const summary = $derived(report.summary);

	/** Read off the archetypes on screen rather than fixed; see confidenceFloor. */
	const minDecks = $derived(
		confidenceFloor(
			report.archetypes.map((usage) => usage.archetypeDecks),
			2
		)
	);
	/** Closer than this the two sides are the same number. */
	const EDGE = 2;

	/**
	 * Coloured only where both sides were played enough: +40 over the one deck that left
	 * the card out is a fact about that deck, not about the card.
	 */
	function toneOf(usage: Usage): string {
		const without = usage.archetypeDecks - usage.decks;
		if (usage.delta === null || Math.min(usage.decks, without) < minDecks) {
			return 'text-muted-foreground';
		}
		if (usage.delta >= EDGE) return 'text-success';
		return usage.delta <= -EDGE ? 'text-destructive' : '';
	}
</script>

{#snippet figure(label: string, value: string, detail: string)}
	<div class="flex min-w-0 flex-col">
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-2xl leading-7 font-semibold tabular-nums">{value}</dd>
		<dd class="text-xs text-muted-foreground tabular-nums">{detail}</dd>
	</div>
{/snippet}

{#snippet deckRow(usage: Usage)}
	<li>
		<a
			href={archetypePath(usage.leader, usage.base)}
			class="flex items-center gap-3 px-3 py-1.5 tabular-nums hover:bg-accent/40"
		>
			<DeckName
				leader={usage.leader}
				base={usage.base}
				aspect={usage.aspect}
				subtitle={false}
				class="flex-1"
			/>
			<span
				class="flex w-20 shrink-0 flex-col gap-1 sm:w-28"
				title={m.card_meta_decks_of({ decks: usage.decks, total: usage.archetypeDecks })}
			>
				<span class="flex items-baseline justify-between gap-1">
					<span class="font-medium">{percent(usage.inclusion, 0)}</span>
					<span class="text-xs text-muted-foreground">{usage.decks}</span>
				</span>
				<Meter value={usage.inclusion} peak={100} />
			</span>
			<span class="hidden w-12 shrink-0 text-right sm:block">{decimal(usage.averageCopies)}</span>
			<span class="hidden w-14 shrink-0 text-right md:block">{percent(usage.winPercentage)}</span>
			<span class="hidden w-14 shrink-0 text-right text-muted-foreground md:block">
				{percent(usage.withoutWinPercentage)}
			</span>
			<span class="w-12 shrink-0 text-right font-semibold {toneOf(usage)}">
				{signed(usage.delta)}
			</span>
		</a>
	</li>
{/snippet}

{#if report.archetypes.length === 0}
	<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
		{m.card_meta_none()}
	</p>
{:else}
	<div class="flex flex-col gap-6">
		{#if summary}
			<dl class="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
				{@render figure(
					m.card_meta_stat_decks(),
					percent(report.inclusion),
					m.card_meta_reach_detail({
						decks: formatCount(report.decks),
						total: formatCount(report.totalDecks)
					})
				)}
				{@render figure(
					m.card_meta_stat_copies(),
					decimal(summary.averageCopies),
					m.card_meta_playset({ rate: decimal(summary.playsetPercentage, 0), max: MAX_COPIES })
				)}
				{@render figure(
					m.card_meta_column_with(),
					percent(summary.winPercentage),
					m.card_meta_same_decks()
				)}
				{@render figure(
					m.card_meta_column_without(),
					percent(summary.withoutWinPercentage),
					m.card_meta_gap_detail({ gap: signed(summary.delta) })
				)}
				{@render figure(
					m.card_meta_stat_conversion(),
					summary.conversionLift === null
						? '—'
						: m.meta_conversion_lift({ lift: decimal(summary.conversionLift, 2) }),
					summary.conversionEntries > 0
						? m.card_meta_cut_detail({
								made: summary.conversionMade,
								entries: summary.conversionEntries
							})
						: m.card_meta_summary_conversion_none()
				)}
			</dl>
		{/if}

		{#if report.trend.inclusion.length > 1}
			<TrendChart
				wide
				values={report.trend.inclusion}
				labels={report.trend.buckets}
				format={(value) => percent(value)}
				caption={m.card_meta_trend_axis()}
			/>
		{/if}

		<section class="flex flex-col gap-2">
			<h3 class="font-display text-lg font-semibold">
				{m.card_meta_who({ count: report.archetypes.length })}
			</h3>
			<div class="overflow-hidden rounded-lg border border-border bg-card">
				<div
					class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
				>
					<span class="min-w-0 flex-1">{m.card_meta_column_deck()}</span>
					<span class="w-20 shrink-0 sm:w-28">{m.card_meta_column_inclusion()}</span>
					<span class="hidden w-12 shrink-0 text-right sm:block">{m.card_meta_column_copies()}</span
					>
					<span class="hidden w-14 shrink-0 text-right md:block">{m.card_meta_short_with()}</span>
					<span class="hidden w-14 shrink-0 text-right md:block">{m.card_meta_short_without()}</span
					>
					<span class="w-12 shrink-0 text-right">{m.card_meta_column_delta()}</span>
				</div>
				<ul class="divide-y divide-border/60">
					{#each shown as usage (`${usage.leader}\n${usage.base}`)}{@render deckRow(usage)}{/each}
				</ul>
			</div>
			{#if shown.length < report.archetypes.length}
				<div>
					<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
						{m.compare_show_all({ count: report.archetypes.length })}
					</Button>
				</div>
			{/if}
		</section>
	</div>
{/if}
