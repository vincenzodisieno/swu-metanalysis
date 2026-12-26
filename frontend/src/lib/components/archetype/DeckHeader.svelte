<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { leaderParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { BAND_CLASS, BAND_LABEL, formatInterval, intervalClass } from '$lib/bands';
	import { followingState } from '$lib/following.svelte';
	import { formatCount } from '$lib/utils';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FollowButton from '$lib/components/following/FollowButton.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent, signed } from '$lib/figures';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	/**
	 * What the deck is and how it is doing, before anything about why.
	 *
	 * The leader's own illustration is the only picture on the page large enough to be
	 * one: it is what a reader arriving from a link recognises before reading a word.
	 */
	interface Props {
		deck: DeckScore;
		rank: number;
		fieldSize: number;
		/** Points of share gained since the last closed weekend, where there was one. */
		shareChange: number | null;
		/** The deck exists, but not under the filters in force: there are no figures to show. */
		outOfScope: boolean;
	}

	let { deck, rank, fieldSize, shareChange, outOfScope }: Props = $props();

	const parts = $derived(leaderParts(deck.leader));
</script>

{#snippet figure(label: string, value: string, detail: string, tone = '')}
	<div class="flex min-w-0 flex-col">
		<dt class="truncate text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-2xl leading-7 font-semibold tabular-nums {tone}">{value}</dd>
		<dd class="text-xs text-muted-foreground tabular-nums">{detail}</dd>
	</div>
{/snippet}

<header class="flex flex-col gap-3">
	<div class="flex items-center justify-between gap-3">
		<a
			href={resolve('/meta')}
			class="inline-flex min-h-9 w-fit items-center gap-1 text-sm text-primary hover:underline"
		>
			<ChevronLeft class="size-4" aria-hidden="true" />
			{m.archetype_back()}
		</a>
		<FollowButton
			following={followingState.followsDeck(deck)}
			onchange={(following) => followingState.followDeck(deck, following)}
		/>
	</div>

	<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
		<div class="flex min-w-0 items-center gap-4 lg:w-96 lg:shrink-0">
			<span class="relative w-32 shrink-0 overflow-hidden rounded-lg sm:w-40">
				<CardImage
					name={deck.leader}
					type="Leader"
					shape="scene"
					class="aspect-[3/2] w-full rounded-none"
					alt=""
				/>
				<span class="absolute inset-x-0 bottom-0 h-1 {aspectDot(deck.aspect)}"></span>
			</span>
			<div class="min-w-0">
				<h1 class="font-display text-2xl leading-7 font-semibold text-balance sm:text-3xl">
					{parts.character}
				</h1>
				{#if parts.subtitle}
					<p class="truncate text-sm text-muted-foreground">{parts.subtitle}</p>
				{/if}
				<p class="mt-1 flex items-center gap-1.5 font-medium">
					<span class="size-2.5 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
					<span class="truncate">{deck.base}</span>
				</p>
			</div>
		</div>

		{#if !outOfScope}
			<dl class="grid min-w-0 flex-1 grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3">
				{@render figure(
					m.archetype_rank(),
					`${rank}`,
					m.archetype_rank_detail({ total: fieldSize })
				)}
				{@render figure(
					m.meta_share(),
					percent(deck.metaPercentage),
					shareChange === null
						? m.archetype_share_none()
						: `${signed(shareChange)} ${m.archetype_since_last_week()}`
				)}
				{@render figure(
					m.archetype_entries(),
					formatCount(deck.entries),
					m.archetype_entries_detail()
				)}
				{@render figure(
					m.meta_win_rate(),
					percent(deck.winPercentage),
					m.meta_match_count({ count: formatCount(deck.totalMatches) }),
					intervalClass(deck.winInterval)
				)}
				{@render figure(
					m.meta_meta_win_rate(),
					percent(deck.metaWinPercentage),
					`${BAND_LABEL[deck.band]()}, ${formatInterval(deck.metaWinInterval)}`,
					BAND_CLASS[deck.band]
				)}
				{@render figure(
					m.meta_conversion(),
					deck.conversionLift === null
						? '—'
						: m.meta_conversion_lift({ lift: decimal(deck.conversionLift, 2) }),
					deck.conversionPercentage === null || deck.expectedConversionPercentage === null
						? m.meta_conversion_entries({ entries: deck.conversionEntries })
						: m.meta_conversion_rates({
								rate: decimal(deck.conversionPercentage, 0),
								expected: decimal(deck.expectedConversionPercentage, 0)
							})
				)}
			</dl>
		{/if}
	</div>
</header>
