<script lang="ts">
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, leaderParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { BAND_CLASS, formatInterval } from '$lib/bands';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import DeckExportBar from '$lib/components/decks/DeckExportBar.svelte';
	import MissingPillars from '$lib/components/decks/MissingPillars.svelte';
	import type { ExportDeck } from '$lib/deck-export';
	import type { Registry } from '$api-registry/schema';
	import type { Band } from '$shared/meta';
	import { decimal, percent, place } from '$lib/figures';

	type Analysis = Registry['decks.decks.analyze']['types']['response']['data'];
	type Verdict = NonNullable<Analysis['verdict']>;

	/**
	 * The answer before the evidence: whether to bring this deck into this meta, and
	 * whether the list is close to the ones that got those results.
	 */
	interface Props {
		analysis: Analysis;
		name: string;
		exportDeck: ExportDeck;
	}

	let { analysis, name, exportDeck }: Props = $props();

	const verdict = $derived(analysis.verdict);
	const archetype = $derived(analysis.archetype);
	const leader = $derived(archetype?.leader ?? analysis.leader?.name ?? '');
	const base = $derived(archetype?.base ?? analysis.base?.name);
	const aspect = $derived(analysis.base?.card?.aspects?.[0] ?? null);
	const parts = $derived(leaderParts(leader.replace(' | ', ', ')));

	const HEADLINE: Record<Band, () => string> = {
		above: m.verdict_above,
		level: m.verdict_level,
		below: m.verdict_below,
		thin: m.verdict_thin
	};

	/** Under this share of the pillars the archetype's results are not this list's. */
	const CLOSE_LIST = 0.75;
	const pillarShare = ({ pillars }: Verdict) =>
		pillars.total === 0 ? 1 : pillars.held / pillars.total;

	function listSentence(current: Verdict): string {
		if (current.pillars.total === 0) return m.verdict_list_open();
		if (pillarShare(current) >= CLOSE_LIST) return m.verdict_list_close();
		return m.verdict_list_far();
	}

	/** A handful of matches between a handful of lists is an anecdote, not a rate. */
	const NEAR_MATCHES = 20;

	const PROBLEM: Record<string, () => string> = {
		no_leader: m.deck_problem_no_leader,
		no_base: m.deck_problem_no_base,
		main_short: () => m.deck_problem_main_short({ size: analysis.mainSize }),
		too_many_copies: m.deck_problem_too_many_copies,
		unresolved: m.deck_problem_unresolved
	};
</script>

{#snippet figure(label: string, value: string, detail: string, tone = '')}
	<div class="flex min-w-0 flex-col">
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-2xl leading-7 font-semibold tabular-nums {tone}">{value}</dd>
		<dd class="text-xs text-muted-foreground tabular-nums">{detail}</dd>
	</div>
{/snippet}

<section class="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:p-5">
	<div class="flex items-start gap-4">
		{#if leader}
			<span class="relative w-24 shrink-0 overflow-hidden rounded-lg sm:w-36">
				<CardImage
					name={leader}
					type="Leader"
					shape="scene"
					class="aspect-[3/2] w-full rounded-none"
					alt=""
				/>
				<span class="absolute inset-x-0 bottom-0 h-1 {aspectDot(aspect)}"></span>
			</span>
		{/if}
		<div class="flex min-w-0 flex-col gap-1">
			<p class="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
				{#if archetype}
					<a
						href={archetypePath(archetype.leader, archetype.base)}
						class="font-medium text-foreground hover:underline"
					>
						{parts.character}
					</a>
				{:else}
					<span class="font-medium text-foreground">{parts.character}</span>
				{/if}
				{#if base}
					<span class="inline-flex items-center gap-1.5">
						<span class="size-2 rounded-full {aspectDot(aspect)}"></span>{base}
					</span>
				{/if}
			</p>
			<h2 class="font-display text-xl leading-7 font-semibold text-balance sm:text-2xl">
				{verdict ? HEADLINE[verdict.deck.band]() : m.verdict_none()}
			</h2>
			<p class="max-w-[62ch] text-sm text-pretty text-muted-foreground">
				{verdict ? listSentence(verdict) : m.deck_archetype_missing()}
			</p>
		</div>
	</div>

	{#if archetype?.widenedTo}
		<p class="text-sm text-warning">{m.deck_archetype_widened({ set: archetype.widenedTo })}</p>
	{/if}
	{#if analysis.problems.length > 0}
		<ul class="flex flex-col gap-1">
			{#each analysis.problems as problem (problem)}
				<li class="flex items-start gap-1.5 text-sm text-warning">
					<TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<span>
						{PROBLEM[problem]?.() ?? problem}
						{#if problem === 'unresolved'}{analysis.unresolved.join(', ')}{/if}
					</span>
				</li>
			{/each}
		</ul>
	{/if}

	{#if verdict && archetype}
		<dl class="grid grid-cols-2 gap-x-5 gap-y-3 border-t border-border pt-4 lg:grid-cols-4">
			{@render figure(
				m.verdict_figure_field(),
				percent(verdict.deck.metaWinPercentage),
				m.verdict_figure_field_detail({ interval: formatInterval(verdict.deck.metaWinInterval) }),
				BAND_CLASS[verdict.deck.band]
			)}
			{@render figure(
				m.verdict_figure_rank(),
				place(verdict.deck.rank),
				m.verdict_figure_rank_detail({
					share: decimal(verdict.deck.recentPercentage),
					total: verdict.deck.fieldSize
				})
			)}
			{@render figure(
				m.verdict_figure_pillars(),
				`${verdict.pillars.held}/${verdict.pillars.total}`,
				m.verdict_figure_pillars_detail({ lists: archetype.decks })
			)}
			{@render figure(
				m.verdict_figure_near(),
				verdict.similar.near.matches >= NEAR_MATCHES
					? percent(verdict.similar.near.winPercentage, 0)
					: '—',
				verdict.similar.near.lists === 0
					? m.verdict_figure_near_none({ cards: verdict.similar.near.within })
					: m.verdict_figure_near_detail({
							lists: verdict.similar.near.lists,
							matches: verdict.similar.near.matches,
							cards: verdict.similar.near.within
						})
			)}
		</dl>
		{#if analysis.missingPillars.length > 0}
			<MissingPillars pillars={analysis.missingPillars} />
		{/if}
	{/if}

	<DeckExportBar swudb={analysis.swudb} deck={exportDeck} {name} />
</section>
