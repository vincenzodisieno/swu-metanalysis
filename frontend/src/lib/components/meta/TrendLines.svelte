<script lang="ts" module>
	export type TrendLine = {
		id: string;
		leader: string;
		base: string;
		aspect: string;
		/** One per period; null is a week the deck was not played in, and breaks the line. */
		values: (number | null)[];
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { leaderParts } from '$lib/archetype';
	import { aspectDot, aspectText } from '$lib/aspects';
	import { deckColour } from '$lib/leader-colours';
	import { createScale, dayMonth, linePath, localDate, niceDomain } from '$lib/chart';
	import LeaderFace from '$lib/components/common/LeaderFace.svelte';

	/**
	 * A handful of decks on one plot, week by week.
	 *
	 * Each line ends in its leader's face: the colour of a line is the colour of a base,
	 * so two blue decks would be the same line, and a legend would send the eye back and
	 * forth to tell them apart.
	 */
	interface Props {
		lines: TrendLine[];
		/** ISO day each period starts on, same order as the values. */
		periods: string[];
		/** How a period is written in full, over the readings. */
		periodLabel: (iso: string) => string;
		/** The same on the axis, where there is room for two words. */
		tickLabel?: (iso: string) => string;
		format: (value: number) => string;
		/** The line a reading is judged against: even on a win rate. */
		reference?: number | null;
		/** Zero for a share or a count; a win rate has nothing to say that far down. */
		fromZero?: boolean;
		/** The deck to bring forward, from the list under the chart. */
		highlighted?: string | null;
		label: string;
	}

	let {
		lines,
		periods,
		periodLabel,
		tickLabel = shortDay,
		format,
		reference = null,
		fromZero = false,
		highlighted = null,
		label
	}: Props = $props();

	function shortDay(iso: string): string {
		const date = localDate(iso);
		return date ? dayMonth(date) : iso;
	}

	let width = $state(0);
	const narrow = $derived(width > 0 && width < 560);
	const height = $derived(narrow ? 290 : 380);
	const face = $derived(narrow ? 24 : 32);

	const PAD_TOP = 18;
	const PAD_BOTTOM = 28;
	const left = $derived(narrow ? 38 : 48);
	const right = $derived(face + 18);

	const domain = $derived.by(() => {
		const present = lines.flatMap((line) =>
			line.values.filter((value): value is number => value !== null)
		);
		const kept = [...(fromZero ? [0] : []), ...(reference === null ? [] : [reference])];
		return niceDomain(present, kept);
	});

	/** The scale pads both sides alike and this plot does not, so it is drawn shifted. */
	const PAD_X = 6;
	const scale = $derived(
		createScale(
			{ width: Math.max(1, width - left - right), height, padX: PAD_X, padY: PAD_TOP },
			periods.length,
			domain[0],
			domain[1]
		)
	);
	const plotHeight = $derived(height - PAD_BOTTOM + PAD_TOP);
	const y = (value: number) =>
		PAD_TOP + ((scale.y(value) - PAD_TOP) * (plotHeight - PAD_TOP * 2)) / (height - PAD_TOP * 2);
	const x = (index: number) => left + scale.x(index);
	const placed = { x: (index: number) => x(index), y: (value: number) => y(value) };

	const yTicks = $derived.by(() => {
		const [low, high] = domain;
		const steps = 4;
		return Array.from({ length: steps + 1 }, (_, step) => low + ((high - low) * step) / steps);
	});

	/** Counted back from the last period, which is the one that has to be named. */
	const xTicks = $derived.by(() => {
		const stride = Math.max(1, Math.ceil(periods.length / (narrow ? 4 : 9)));
		const ticks: { index: number; text: string }[] = [];
		for (let index = periods.length - 1; index >= 0; index -= stride) {
			ticks.unshift({ index, text: tickLabel(periods[index]) });
		}
		return ticks;
	});

	type End = { line: TrendLine; index: number; at: number; top: number };

	/** Where each face goes: level with the end of its line, moved only to clear the others. */
	const ends = $derived.by(() => {
		const found: End[] = [];
		for (const line of lines) {
			const index = line.values.findLastIndex((value) => value !== null);
			if (index < 0) continue;
			const at = y(line.values[index]!);
			found.push({ line, index, at, top: at });
		}
		found.sort((a, b) => a.at - b.at);
		return spread(found);
	});

	function spread(sorted: End[]): End[] {
		const gap = face + 2;
		const lowest = plotHeight - PAD_TOP;
		for (let index = 1; index < sorted.length; index++) {
			sorted[index].top = Math.max(sorted[index].top, sorted[index - 1].top + gap);
		}
		// Pushed off the bottom, the pile moves back up as one.
		for (let index = sorted.length - 1; index >= 0; index--) {
			const limit = index === sorted.length - 1 ? lowest : sorted[index + 1].top - gap;
			sorted[index].top = Math.min(sorted[index].top, limit);
		}
		return sorted;
	}

	let pointed = $state<{ index: number; id: string | null } | null>(null);
	const active = $derived(pointed?.id ?? highlighted);

	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		const step = (width - left - right - PAD_X * 2) / Math.max(1, periods.length - 1);
		const index = Math.round((event.clientX - box.left - left - PAD_X) / step);
		const bounded = Math.max(0, Math.min(periods.length - 1, index));
		pointed = { index: bounded, id: nearest(bounded, event.clientY - box.top) };
	}

	function nearest(index: number, top: number): string | null {
		let closest: string | null = null;
		let distance = 24;
		for (const line of lines) {
			const value = line.values[index];
			if (value === null) continue;
			const away = Math.abs(y(value) - top);
			if (away < distance) {
				distance = away;
				closest = line.id;
			}
		}
		return closest;
	}

	const readings = $derived.by(() => {
		if (!pointed) return [];
		const { index } = pointed;
		return lines
			.map((line) => ({ line, value: line.values[index] }))
			.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
	});

	const TOOLTIP = 232;
	const tooltipLeft = $derived.by(() => {
		if (!pointed) return 0;
		const at = x(pointed.index);
		return at > width / 2 ? Math.max(0, at - TOOLTIP - 14) : Math.min(width - TOOLTIP, at + 14);
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="relative w-full touch-pan-y select-none"
	style="height: {height}px"
	bind:clientWidth={width}
	onpointermove={point}
	onpointerdown={point}
	onpointerleave={() => (pointed = null)}
>
	{#if width > 0}
		<svg {width} {height} class="absolute inset-0" role="img" aria-label={label}>
			{#each yTicks as tick (tick)}
				<line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} class="stroke-border" />
				<text
					x={left - 8}
					y={y(tick)}
					dy="0.32em"
					text-anchor="end"
					class="fill-muted-foreground text-xs tabular-nums">{format(tick)}</text
				>
			{/each}
			{#if reference !== null}
				<line
					x1={left}
					x2={width - right}
					y1={y(reference)}
					y2={y(reference)}
					class="stroke-muted-foreground"
				/>
			{/if}
			{#each xTicks as tick (tick.index)}
				<text
					x={x(tick.index)}
					y={height - 6}
					text-anchor={tick.index === 0 ? 'start' : 'middle'}
					class="fill-muted-foreground text-xs">{tick.text}</text
				>
			{/each}
			{#if pointed}
				<line
					x1={x(pointed.index)}
					x2={x(pointed.index)}
					y1={PAD_TOP - 8}
					y2={plotHeight - PAD_TOP}
					class="stroke-muted-foreground"
					opacity="0.5"
				/>
			{/if}
			{#each lines as line (line.id)}
				<g
					class="{aspectText(deckColour(line))} transition-opacity duration-150"
					opacity={active && active !== line.id ? 0.18 : 1}
				>
					<path
						d={linePath(line.values, placed)}
						fill="none"
						stroke="currentColor"
						stroke-width={active === line.id ? 3 : 2}
						stroke-linejoin="round"
						stroke-linecap="round"
					/>
					{#if pointed && line.values[pointed.index] !== null}
						<circle
							cx={x(pointed.index)}
							cy={y(line.values[pointed.index]!)}
							r="4.5"
							fill="currentColor"
							class="stroke-card {aspectText(line.aspect)}"
							stroke-width="2"
						/>
					{/if}
				</g>
			{/each}
			{#each ends as end (end.line.id)}
				<line
					x1={x(end.index)}
					y1={end.at}
					x2={width - face - 4}
					y2={end.top}
					class={aspectText(deckColour(end.line))}
					stroke="currentColor"
					stroke-dasharray="2 3"
					opacity={active && active !== end.line.id ? 0.1 : 0.55}
				/>
				<!-- Two decks of one leader are two lines of one colour: the base tells them apart. -->
				<circle
					cx={x(end.index)}
					cy={end.at}
					r="4.5"
					fill="currentColor"
					class="stroke-card {aspectText(end.line.aspect)}"
					stroke-width="2"
					opacity={active && active !== end.line.id ? 0.18 : 1}
				/>
			{/each}
		</svg>

		{#each ends as end (end.line.id)}
			<span
				class="absolute right-0 -translate-y-1/2 overflow-hidden rounded-[5px] transition-opacity duration-150 {active &&
				active !== end.line.id
					? 'opacity-25'
					: ''}"
				style="top: {end.top}px; width: {face}px; height: {face}px"
				title="{end.line.leader} · {end.line.base}"
			>
				<LeaderFace
					leader={end.line.leader}
					base={end.line.base}
					aspect={end.line.aspect}
					baseDot
					preview={false}
					class="size-full"
				/>
			</span>
		{/each}

		{#if pointed}
			<div
				class="pointer-events-none absolute top-2 z-20 rounded-md border border-border bg-popover px-3 py-2 text-sm shadow-lg"
				style="left: {tooltipLeft}px; width: {TOOLTIP}px"
			>
				<p class="mb-1 text-xs text-muted-foreground">{periodLabel(periods[pointed.index])}</p>
				<ul class="flex flex-col gap-0.5">
					{#each readings as reading (reading.line.id)}
						<li
							class="flex items-center gap-2 tabular-nums {active === reading.line.id
								? 'font-semibold'
								: ''}"
						>
							<!-- The line it reads first, then the base as everywhere else. -->
							<span class="h-0.5 w-3 shrink-0 {aspectDot(deckColour(reading.line))}"></span>
							<span class="flex min-w-0 flex-1 items-center gap-1.5 font-display">
								<span class="truncate">{leaderParts(reading.line.leader).character}</span>
								<span class="size-2 shrink-0 rounded-full {aspectDot(reading.line.aspect)}"></span>
								<span class="truncate">{reading.line.base}</span>
							</span>
							{reading.value === null ? m.trend_absent() : format(reading.value)}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	{/if}
</div>
