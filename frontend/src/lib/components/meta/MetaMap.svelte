<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, leaderParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { BAND_LABEL, formatInterval } from '$lib/bands';
	import { formatCount } from '$lib/utils';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	/**
	 * The field as a map: further up is played more, further right wins more against the
	 * field. The two questions a ranking gets asked, on two axes instead of folded into
	 * one number.
	 *
	 * Leaders are drawn as faces because forty dots need a legend and forty faces do not.
	 * Only the most played ones: the long tail is a pile along the bottom that the table
	 * already lists.
	 */
	interface Props {
		rows: DeckScore[];
		loading?: boolean;
		/** Null on an axis whose rows are not archetypes, where a mark leads nowhere. */
		href?: ((deck: DeckScore) => string | null) | null;
		height?: number;
	}

	let {
		rows,
		loading = false,
		href = (deck) => (deck.leader && deck.base ? archetypePath(deck.leader, deck.base) : null),
		height = 440
	}: Props = $props();

	let width = $state(0);
	const narrow = $derived(width > 0 && width < 560);
	/** A phone screen is not tall enough for the desktop drawing and wide enough for half. */
	const drawnHeight = $derived(narrow ? Math.min(height, 360) : height);
	const shown = $derived(
		[...rows].sort((a, b) => b.recentPercentage - a.recentPercentage).slice(0, narrow ? 14 : 24)
	);

	const pad = $derived({ top: 30, right: 26, bottom: 30, left: narrow ? 34 : 46 });

	/** Never narrower than eight points: half a point drawn edge to edge looks like a gulf. */
	const xDomain = $derived.by((): [number, number] => {
		const rates = shown.map((deck) => deck.metaWinPercentage);
		const low = Math.min(49, ...rates) - 0.8;
		const high = Math.max(51, ...rates) + 0.8;
		const missing = Math.max(0, 8 - (high - low)) / 2;
		return [low - missing, high + missing];
	});
	/** Room above the most played face and under the names of the least played ones. */
	const yDomain = $derived.by(() => {
		const shares = shown.map((deck) => deck.recentPercentage);
		const [low, high] = [Math.sqrt(Math.min(...shares)), Math.sqrt(Math.max(...shares))];
		const margin = Math.max(0.12, (high - low) * 0.14);
		return { low: Math.max(0, low - margin * 1.3), high: high + margin };
	});

	const x = (value: number) =>
		pad.left +
		((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * Math.max(1, width - pad.left - pad.right);

	/** Square root, so the crowd between one and three per cent gets room to be told apart. */
	const y = (value: number) =>
		pad.top +
		((yDomain.high - Math.sqrt(value)) / (yDomain.high - yDomain.low)) *
			Math.max(1, drawnHeight - pad.top - pad.bottom);

	const xTicks = $derived.by(() => {
		const every = xDomain[1] - xDomain[0] > 14 ? 5 : narrow ? 4 : 2;
		const ticks: number[] = [];
		for (let tick = Math.ceil(xDomain[0] / every) * every; tick <= xDomain[1]; tick += every) {
			ticks.push(tick);
		}
		return ticks;
	});
	const yTicks = $derived(
		[0.5, 1, 2, 4, 8, 16, 32].filter(
			(tick) => Math.sqrt(tick) >= yDomain.low && Math.sqrt(tick) <= yDomain.high
		)
	);

	/** Bigger where it is played more, so the eye lands on what one will meet. */
	const sizeOf = (deck: DeckScore) => {
		const [small, large] = narrow ? [24, 38] : [28, 52];
		return Math.round(small + (large - small) * (Math.sqrt(deck.recentPercentage) / yDomain.high));
	};

	type Box = { left: number; right: number; top: number; bottom: number };
	const overlap = (a: Box, b: Box) =>
		a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

	const nameOf = (deck: DeckScore) =>
		deck.leader ? leaderParts(deck.leader).character : deck.base;

	const marks = $derived(
		shown.map((deck) => {
			const size = sizeOf(deck);
			const left = x(deck.metaWinPercentage);
			const top = y(deck.recentPercentage);
			return { deck, size, left, top, name: nameOf(deck) };
		})
	);

	/**
	 * A name goes under its face only where it covers neither a face nor another name:
	 * two strong decks often sit a point apart. The rest say theirs when pointed at.
	 */
	const named = $derived.by(() => {
		const taken: Box[] = marks.map(({ left, top, size }) => ({
			left: left - size / 2,
			right: left + size / 2,
			top: top - size / 2,
			bottom: top + size / 2
		}));
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- filled once inside the derived and never changed after
		const names = new Set<string>();
		for (const mark of marks) {
			const half = (mark.name.length * CHARACTER_WIDTH) / 2;
			const under = mark.top + mark.size / 2 + 1;
			const box = {
				left: mark.left - half,
				right: mark.left + half,
				top: under,
				bottom: under + 14
			};
			const inside =
				box.left >= 0 && box.right <= width && box.bottom <= drawnHeight - pad.bottom + 12;
			if (!inside || taken.some((other) => overlap(box, other))) continue;
			taken.push(box);
			names.add(mark.deck.label);
		}
		return names;
	});

	let hovered = $state<string | null>(null);
	const active = $derived(marks.find((mark) => mark.deck.label === hovered) ?? null);

	const tooltip = $derived.by(() => {
		if (!active) return null;
		const left = Math.min(Math.max(active.left, TOOLTIP_HALF), width - TOOLTIP_HALF);
		const below = active.top < 150;
		const gap = active.size / 2 + 8;
		return { left, top: active.top + (below ? gap : -gap), below };
	});

	/** Barlow Semi Condensed at 12px, on average; only used to keep names apart. */
	const CHARACTER_WIDTH = 5.8;
	const TOOLTIP_HALF = 120;
</script>

{#if loading}
	<Skeleton class="h-90 w-full" rounded="md" />
{:else if shown.length === 0}
	<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
{:else}
	<div
		class="relative w-full select-none"
		style="height: {drawnHeight}px"
		bind:clientWidth={width}
		role="group"
		aria-label={m.meta_map_label()}
	>
		{#if width > 0}
			<svg {width} height={drawnHeight} class="absolute inset-0" aria-hidden="true">
				<rect
					x={x(50)}
					y={pad.top}
					width={Math.max(0, width - pad.right + 12 - x(50))}
					height={drawnHeight - pad.top - pad.bottom}
					class="fill-success"
					opacity="0.05"
				/>
				<rect
					x={pad.left}
					y={pad.top}
					width={Math.max(0, x(50) - pad.left)}
					height={drawnHeight - pad.top - pad.bottom}
					class="fill-destructive"
					opacity="0.05"
				/>
				{#each yTicks as tick (tick)}
					<line
						x1={pad.left}
						x2={width - pad.right + 12}
						y1={y(tick)}
						y2={y(tick)}
						class="stroke-border"
					/>
					<text
						x={pad.left - 8}
						y={y(tick)}
						dy="0.32em"
						text-anchor="end"
						class="fill-muted-foreground text-xs tabular-nums"
						>{percent(tick, Number.isInteger(tick) ? 0 : 1)}</text
					>
				{/each}
				{#each xTicks as tick (tick)}
					<text
						x={x(tick)}
						y={drawnHeight - pad.bottom + 18}
						text-anchor="middle"
						class="fill-muted-foreground text-xs tabular-nums"
						>{percent(tick, Number.isInteger(tick) ? 0 : 1)}</text
					>
				{/each}
				<line
					x1={x(50)}
					x2={x(50)}
					y1={pad.top}
					y2={drawnHeight - pad.bottom}
					class="stroke-muted-foreground"
				/>
				<text
					x={x(50) - 8}
					y={pad.top - 10}
					text-anchor="end"
					class="fill-muted-foreground text-xs"
				>
					{narrow ? m.meta_map_loses_short() : m.meta_map_loses()}
				</text>
				<text x={x(50) + 8} y={pad.top - 10} class="fill-muted-foreground text-xs">
					{narrow ? m.meta_map_wins_short() : m.meta_map_wins()}
				</text>
				<text x={0} y={pad.top - 10} class="fill-muted-foreground text-xs">
					{narrow ? '' : m.meta_recent_share()}
				</text>

				<!-- How sure the position is, drawn for the one being looked at: for all of them
					 at once the bars were most of the picture. -->
				{#if active}
					<line
						x1={Math.max(pad.left, x(active.deck.metaWinInterval[0]))}
						x2={Math.min(width - pad.right + 12, x(active.deck.metaWinInterval[1]))}
						y1={active.top}
						y2={active.top}
						class="stroke-foreground"
						stroke-width="2"
						stroke-linecap="round"
						opacity="0.6"
					/>
				{/if}
			</svg>

			{#each marks as mark (mark.deck.label)}
				{@const link = href?.(mark.deck) ?? null}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<svelte:element
					this={link ? 'a' : 'span'}
					href={link ?? undefined}
					class="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-md outline-offset-2 {hovered ===
					mark.deck.label
						? 'z-20'
						: hovered
							? 'opacity-45'
							: ''} transition-opacity duration-150"
					style="left: {mark.left}px; top: {mark.top}px"
					aria-label={m.meta_map_mark({
						deck: mark.deck.label,
						share: decimal(mark.deck.recentPercentage),
						win: decimal(mark.deck.metaWinPercentage)
					})}
					onpointerenter={() => (hovered = mark.deck.label)}
					onpointerleave={() => (hovered = null)}
					onfocusin={() => (hovered = mark.deck.label)}
					onfocusout={() => (hovered = null)}
				>
					<span
						class="relative block overflow-hidden rounded-md ring-2 ring-background"
						style="width: {mark.size}px; height: {mark.size}px"
					>
						{#if mark.deck.leader}
							<CardImage
								name={mark.deck.leader}
								type="Leader"
								shape="face"
								class="size-full cursor-pointer rounded-none"
								alt=""
								preview={false}
							/>
						{:else}
							<span class="block size-full {aspectDot(mark.deck.aspect)}"></span>
						{/if}
						<span class="absolute inset-x-0 bottom-0 h-1 {aspectDot(mark.deck.aspect)}"></span>
					</span>
					{#if named.has(mark.deck.label)}
						<span
							class="pointer-events-none absolute top-full mt-px font-display text-xs leading-[14px] whitespace-nowrap"
						>
							{mark.name}
						</span>
					{/if}
				</svelte:element>
			{/each}

			{#if active && tooltip}
				<div
					class="pointer-events-none absolute z-30 w-60 rounded-md border border-border bg-popover px-3 py-2 text-sm shadow-lg"
					style="left: {tooltip.left}px; top: {tooltip.top}px; transform: translate(-50%, {tooltip.below
						? '0'
						: '-100%'})"
				>
					<p class="font-display font-semibold">{active.name}</p>
					<p class="flex items-center gap-1.5 text-xs text-muted-foreground">
						<span class="size-1.5 rounded-full {aspectDot(active.deck.aspect)}"></span>
						{active.deck.base}
					</p>
					<dl class="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs tabular-nums">
						<dt class="text-muted-foreground">{m.meta_recent_share()}</dt>
						<dd class="text-right font-medium">{percent(active.deck.recentPercentage)}</dd>
						<dt class="text-muted-foreground">{m.meta_meta_win_rate()}</dt>
						<dd class="text-right font-medium">{percent(active.deck.metaWinPercentage)}</dd>
						<dt class="text-muted-foreground">{BAND_LABEL[active.deck.band]()}</dt>
						<dd class="text-right">{formatInterval(active.deck.metaWinInterval)}</dd>
						<dt class="text-muted-foreground">{m.meta_matches()}</dt>
						<dd class="text-right">{formatCount(active.deck.totalMatches)}</dd>
					</dl>
				</div>
			{/if}
		{/if}
	</div>
{/if}
