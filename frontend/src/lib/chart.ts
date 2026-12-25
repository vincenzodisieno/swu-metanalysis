import { getLocale } from '$lib/paraglide/runtime';

/**
 * Geometry for the small-multiple line charts, kept out of the component so it
 * is a function of its inputs and can be reasoned about without a DOM.
 *
 * Everything works in the SVG's own viewBox units. The element is drawn at
 * whatever width its column happens to be and scales with `preserveAspectRatio`,
 * so nothing here needs a pixel measurement - and no text lives inside the SVG,
 * precisely so that scaling cannot change a font size.
 */
export type ChartBox = {
	width: number;
	height: number;
	padX: number;
	padY: number;
};

/**
 * Shared so the axis labels, which are HTML beside the SVG, can be placed
 * against the same plot area the marks are drawn in.
 */
export const CHART_BOX: ChartBox = { width: 320, height: 110, padX: 7, padY: 9 };

/** Where a value sits in the drawn box, as a CSS percentage from the top. */
export function topPercent(value: number, [min, max]: [number, number], box = CHART_BOX): number {
	const span = max - min;
	const fraction = span > 0 ? (max - value) / span : 0.5;
	return ((box.padY + fraction * (box.height - box.padY * 2)) / box.height) * 100;
}

/**
 * Where a period sits across the drawn box, as a CSS percentage from the left.
 *
 * The mirror of topPercent, and it exists for the same reason: the axis labels
 * are HTML beside the SVG, so they can only line up with their points if they
 * are placed by the same arithmetic the line is drawn with. Spacing them evenly
 * instead - which is what a flex row does - puts the middle label under the
 * middle of the *box*, which is only the middle point when there are three.
 */
export function leftPercent(index: number, count: number, box = CHART_BOX): number {
	if (count <= 1) return 50;
	const step = (box.width - box.padX * 2) / (count - 1);
	return ((box.padX + index * step) / box.width) * 100;
}

/**
 * An ISO day read as a calendar day in the reader's own zone.
 *
 * `new Date('2026-08-03')` is UTC midnight, which is the 2nd anywhere west of
 * Greenwich - so every axis label would name the day before the one the API
 * sent, and the last point on a chart would disagree with the table beside it.
 */
export function localDate(iso: string): Date | null {
	const [year, month, day] = iso.split('-').map(Number);
	if (!year || !month || !day) return null;
	return new Date(year, month - 1, day);
}

/** The form an axis tick is written in: a day and its month, nothing else. */
export function dayMonth(date: Date): string {
	return date.toLocaleDateString(getLocale(), { day: '2-digit', month: 'short' });
}

export type ChartScale = {
	x: (index: number) => number;
	y: (value: number) => number;
};

export function createScale(box: ChartBox, count: number, min: number, max: number): ChartScale {
	const innerWidth = box.width - box.padX * 2;
	const innerHeight = box.height - box.padY * 2;
	// A single period has no span to spread over, so it sits in the middle
	// rather than pinned to the left edge with an empty plot beside it.
	const step = count > 1 ? innerWidth / (count - 1) : 0;
	const span = max - min;

	return {
		x: (index) => (count > 1 ? box.padX + index * step : box.width / 2),
		// Pinned to the edge rather than drawn off it: the domain is trimmed, so
		// a value can sit outside it, and the viewBox would clip that mark away
		// entirely - leaving an empty plot where the card's own headline figure
		// says the deck is the biggest in the grid.
		y: (value) => {
			const bounded = Math.min(max, Math.max(min, value));
			return span > 0
				? box.height - box.padY - ((bounded - min) / span) * innerHeight
				: box.height - box.padY - innerHeight / 2;
		}
	};
}

/**
 * One `d` attribute, broken into a subpath per run of present values.
 *
 * A period the deck did not appear in is a null, not a zero, and the line stops
 * rather than diving to the floor and back - drawing through an absence states
 * a collapse that never happened.
 */
export function linePath(values: (number | null)[], scale: ChartScale): string {
	const parts: string[] = [];
	let run = 0;
	let lastPoint = '';

	/*
	 * A subpath that is nothing but a moveto draws nothing at all - SVG has no
	 * geometry to stroke and the round linecap has nothing to cap. So a period
	 * the deck appeared in *on its own*, between two absences, vanished from
	 * the plot entirely: no line, and no dot either, because only the endpoint
	 * and the hovered period get one. Whole weeks were missing from charts that
	 * had the data. A zero-length lineto is the same point drawn as a dot.
	 */
	function closeRun() {
		if (run === 1) parts.push(`L${lastPoint}`);
		run = 0;
	}

	values.forEach((value, index) => {
		if (value === null) {
			closeRun();
			return;
		}
		lastPoint = `${scale.x(index)} ${scale.y(value)}`;
		parts.push(`${run === 0 ? 'M' : 'L'}${lastPoint}`);
		run += 1;
	});
	closeRun();

	return parts.join(' ');
}

/** Every point that has a value, for the dots drawn on top of the line. */
export function presentPoints(
	values: (number | null)[],
	scale: ChartScale
): { index: number; value: number; x: number; y: number }[] {
	return values.flatMap((value, index) =>
		value === null ? [] : [{ index, value, x: scale.x(index), y: scale.y(value) }]
	);
}

/**
 * A domain rounded out to a readable step, never inverted and never zero-height.
 *
 * `include` forces a value into range whatever the data does - the win-rate
 * charts pass 50 so the even-matchup line is always on screen, which is the
 * only thing that makes one plot's slope comparable to another's.
 */
export function niceDomain(values: number[], include: number[] = []): [number, number] {
	const all = [...values, ...include];
	if (all.length === 0) return [0, 1];

	const low = Math.min(...all);
	const high = Math.max(...all);
	if (high === low) return [low - 1, high + 1];

	const step = niceStep((high - low) / 4);
	return [Math.floor(low / step) * step, Math.ceil(high / step) * step];
}

/**
 * A domain over the bulk of the data rather than its extremes.
 *
 * A shared scale is only worth having if the shapes on it move. One deck that
 * went 3-0 in a thin week reads as a 100% period, and on a min-max domain that
 * single reading flattens every win-rate plot in the grid against the 50% line.
 * Trimming the tails costs the outlier its exact position - it draws outside
 * the box and the viewBox clips it - and buys every other plot its shape back.
 */
export function trimmedDomain(
	values: number[],
	lowQuantile: number,
	highQuantile: number,
	include: number[] = []
): [number, number] {
	if (values.length === 0) return niceDomain([], include);
	const sorted = [...values].sort((a, b) => a - b);
	return niceDomain([quantile(sorted, lowQuantile), quantile(sorted, highQuantile)], include);
}

/** Linear interpolation between the two neighbouring ranks, on sorted input. */
function quantile(sorted: number[], fraction: number): number {
	if (sorted.length === 1) return sorted[0];
	const position = (sorted.length - 1) * Math.min(1, Math.max(0, fraction));
	const lower = Math.floor(position);
	const upper = Math.ceil(position);
	if (lower === upper) return sorted[lower];
	return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/**
 * Rounds a rough interval to 1, 2, 5 or 10 times a power of ten.
 *
 * The thresholds sit at the midpoints rather than at the values themselves:
 * snapping 2.4 up to 5 would leave a plot with two gridline intervals where
 * four were asked for.
 */
function niceStep(rough: number): number {
	const magnitude = 10 ** Math.floor(Math.log10(rough));
	const normalized = rough / magnitude;
	const snapped = normalized <= 1.5 ? 1 : normalized <= 3 ? 2 : normalized <= 7 ? 5 : 10;
	return snapped * magnitude;
}
