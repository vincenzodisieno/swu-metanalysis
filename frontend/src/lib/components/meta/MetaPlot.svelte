<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { aspectText } from '$lib/aspects';
	import { BAND_LABEL, formatInterval } from '$lib/bands';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { ASPECTS } from '$shared/star_wars';
	import type { Registry } from '$api-registry/schema';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	/**
	 * Share against meta win rate, one point per archetype.
	 *
	 * The two questions a ranking gets asked - what will I face, what wins - on
	 * two axes instead of folded into one number, which is what the impact score
	 * tried and failed to do. Up is played more, right wins more against the
	 * field; the bar through a point is its 95% interval, and the dashed line is
	 * 50%, the axis every win rate is read against.
	 *
	 * Only the first archetypes by relevance: forty points on a phone are a smear,
	 * and the long tail is a cloud at the bottom that the table already lists.
	 */
	interface Props {
		rows: DeckScore[];
		loading?: boolean;
		href?: (deck: DeckScore) => string | null;
	}

	let { rows, loading = false, href }: Props = $props();

	let width = $state(0);
	const narrow = $derived(width > 0 && width < 640);
	const shown = $derived(rows.slice(0, narrow ? 12 : 25));
	/** The few that get a name beside the point; the rest have it on hover. */
	const LABELLED = 6;

	const height = $derived(narrow ? 340 : 440);
	const pad = { top: 12, right: 16, bottom: 40, left: 44 };

	const xDomain = $derived.by((): [number, number] => {
		const lows = shown.map((deck) => deck.metaWinInterval[0]);
		const highs = shown.map((deck) => deck.metaWinInterval[1]);
		let low = Math.floor(Math.min(48, ...lows));
		let high = Math.ceil(Math.max(52, ...highs));
		// Never narrower than ten points: a tight field drawn edge to edge makes
		// half a point look like a gulf.
		if (high - low < 10) {
			const grow = (10 - (high - low)) / 2;
			low = Math.floor(low - grow);
			high = Math.ceil(high + grow);
		}
		return [low, high];
	});
	const yMax = $derived(Math.max(1, ...shown.map((deck) => deck.metaPercentage)) * 1.12);

	const x = (value: number) =>
		pad.left +
		((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * Math.max(1, width - pad.left - pad.right);
	const y = (value: number) =>
		pad.top + (1 - value / yMax) * Math.max(1, height - pad.top - pad.bottom);

	const step = (span: number) => (span > 24 ? 5 : span > 12 ? 2 : 1);
	const xTicks = $derived.by(() => {
		const every = step(xDomain[1] - xDomain[0]);
		const ticks: number[] = [];
		for (let tick = Math.ceil(xDomain[0] / every) * every; tick <= xDomain[1]; tick += every) {
			ticks.push(tick);
		}
		return ticks;
	});
	const yTicks = $derived.by(() => {
		const every = yMax > 12 ? 4 : yMax > 6 ? 2 : yMax > 3 ? 1 : 0.5;
		const ticks: number[] = [];
		for (let tick = 0; tick <= yMax; tick += every) ticks.push(tick);
		return ticks;
	});

	const shortName = (deck: DeckScore) => (deck.leader || deck.base).split(',')[0];

	/**
	 * Where each of the first few names goes, or nowhere.
	 *
	 * Two strong decks often sit a point apart, and names written blindly to the
	 * right of every point land on each other. Each tries the four corners around
	 * its point in turn and takes the first that overlaps no name already placed
	 * and stays inside the frame; one that fits nowhere is left to its tooltip.
	 */
	const LABEL_HEIGHT = 12;
	const labels = $derived.by(() => {
		const placed: { left: number; top: number; right: number; bottom: number }[] = [];
		const result: Record<string, { x: number; y: number; anchor: 'start' | 'end' }> = {};
		for (const deck of shown.slice(0, LABELLED)) {
			const name = shortName(deck);
			const textWidth = name.length * 6.2;
			const cx = x(deck.metaWinPercentage);
			const cy = y(deck.metaPercentage);
			const corners = [
				{ dx: 9, dy: -8, anchor: 'start' as const },
				{ dx: 9, dy: 16, anchor: 'start' as const },
				{ dx: -9, dy: -8, anchor: 'end' as const },
				{ dx: -9, dy: 16, anchor: 'end' as const }
			];
			for (const corner of corners) {
				const left = corner.anchor === 'start' ? cx + corner.dx : cx + corner.dx - textWidth;
				const box = {
					left,
					right: left + textWidth,
					top: cy + corner.dy - LABEL_HEIGHT,
					bottom: cy + corner.dy
				};
				const inside = box.left >= pad.left && box.right <= width - pad.right && box.top >= 0;
				const clear = placed.every(
					(other) =>
						box.right < other.left ||
						box.left > other.right ||
						box.bottom < other.top ||
						box.top > other.bottom
				);
				if (inside && clear) {
					placed.push(box);
					result[deck.label] = { x: cx + corner.dx, y: cy + corner.dy, anchor: corner.anchor };
					break;
				}
			}
		}
		return result;
	});

	let hovered = $state<DeckScore | null>(null);

	/** Half the tooltip's width plus a margin, so it never leaves the frame. */
	const TOOLTIP_HALF = 118;

	const tooltip = $derived.by(() => {
		if (!hovered) return null;
		const left = Math.min(
			Math.max(x(hovered.metaWinPercentage), TOOLTIP_HALF),
			Math.max(TOOLTIP_HALF, width - TOOLTIP_HALF)
		);
		const top = y(hovered.metaPercentage);
		return { left, top, below: top < 110 };
	});
</script>

{#if loading}
	<Skeleton class="h-80 w-full" rounded="md" />
{:else if shown.length === 0}
	<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
{:else}
	<div class="flex flex-col gap-2">
		<p class="text-xs text-muted-foreground">{m.meta_plot_hint({ shown: shown.length })}</p>

		<div class="relative w-full" bind:clientWidth={width}>
			{#if width > 0}
				<svg
					{width}
					{height}
					role="img"
					aria-label={m.meta_plot_label()}
					class="block overflow-visible"
				>
					<!-- Recessive grid: it is there to read values off, not to be seen. -->
					{#each yTicks as tick (tick)}
						<line
							x1={pad.left}
							x2={width - pad.right}
							y1={y(tick)}
							y2={y(tick)}
							class="stroke-border"
							stroke-width="1"
						/>
						<text
							x={pad.left - 6}
							y={y(tick)}
							dy="0.32em"
							text-anchor="end"
							class="fill-muted-foreground text-[0.6875rem] tabular-nums">{tick}%</text
						>
					{/each}
					{#each xTicks as tick (tick)}
						<text
							x={x(tick)}
							y={height - pad.bottom + 16}
							text-anchor="middle"
							class="fill-muted-foreground text-[0.6875rem] tabular-nums">{tick}%</text
						>
					{/each}

					<line
						x1={x(50)}
						x2={x(50)}
						y1={pad.top}
						y2={height - pad.bottom}
						class="stroke-muted-foreground"
						stroke-width="1"
						stroke-dasharray="4 4"
					/>

					<text
						x={(pad.left + width - pad.right) / 2}
						y={height - 4}
						text-anchor="middle"
						class="fill-muted-foreground text-xs">{m.meta_meta_win_rate()}</text
					>
					<text
						transform="translate(12 {(pad.top + height - pad.bottom) / 2}) rotate(-90)"
						text-anchor="middle"
						class="fill-muted-foreground text-xs">{m.meta_share()}</text
					>

					{#each shown as deck (deck.label)}
						{@const link = href?.(deck) ?? null}
						{@const cx = x(deck.metaWinPercentage)}
						{@const cy = y(deck.metaPercentage)}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<g
							class={aspectText(deck.aspect)}
							onpointerenter={() => (hovered = deck)}
							onpointerleave={() => (hovered = null)}
							onfocusin={() => (hovered = deck)}
							onfocusout={() => (hovered = null)}
						>
							<line
								x1={x(deck.metaWinInterval[0])}
								x2={x(deck.metaWinInterval[1])}
								y1={cy}
								y2={cy}
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								opacity="0.35"
							/>
							<svelte:element
								this={link ? 'a' : 'g'}
								href={link ?? undefined}
								aria-label={deck.label}
							>
								<!-- A hit target bigger than the mark, so a thumb finds it. -->
								<circle {cx} {cy} r="14" fill="transparent" />
								<circle
									{cx}
									{cy}
									r={hovered === deck ? 7 : 5.5}
									fill="currentColor"
									class="stroke-background"
									stroke-width="2"
								/>
							</svelte:element>
							{#if labels[deck.label]}
								{@const label = labels[deck.label]}
								<text
									x={label?.x}
									y={label?.y}
									text-anchor={label?.anchor}
									class="pointer-events-none fill-foreground text-[0.6875rem]"
									>{shortName(deck)}</text
								>
							{/if}
						</g>
					{/each}
				</svg>

				{#if hovered && tooltip}
					<div
						class="pointer-events-none absolute z-10 w-56 rounded-md border border-border bg-popover p-2 text-xs shadow-md"
						style="left: {tooltip.left}px; top: {tooltip.below
							? tooltip.top + 14
							: tooltip.top - 14}px; transform: translate(-50%, {tooltip.below ? '0' : '-100%'});"
					>
						<p class="truncate font-medium text-foreground">{hovered.label}</p>
						<p class="text-muted-foreground tabular-nums">
							{m.meta_meta_win_rate()}: {hovered.metaWinPercentage.toFixed(1)}% ({formatInterval(
								hovered.metaWinInterval
							)})
						</p>
						<p class="text-muted-foreground tabular-nums">
							{m.meta_share()}: {hovered.metaPercentage.toFixed(1)}% · {m.meta_matches()}: {hovered.totalMatches}
						</p>
						<p class="text-muted-foreground">{BAND_LABEL[hovered.band]()}</p>
					</div>
				{/if}
			{/if}
		</div>

		<!-- The colour is the archetype's aspect, as everywhere else; the names
			 beside the points and the tooltip carry identity too, so colour is
			 never the only way to tell two points apart. -->
		<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
			{#each ASPECTS as aspect (aspect)}
				<span class="flex items-center gap-1.5">
					<svg width="10" height="10" aria-hidden="true" class={aspectText(aspect)}>
						<circle cx="5" cy="5" r="4" fill="currentColor" />
					</svg>
					{aspect}
				</span>
			{/each}
			<span class="flex items-center gap-1.5">
				<svg width="10" height="10" aria-hidden="true" class={aspectText('')}>
					<circle cx="5" cy="5" r="4" fill="currentColor" />
				</svg>
				{m.meta_plot_other()}
			</span>
		</div>
	</div>
{/if}
