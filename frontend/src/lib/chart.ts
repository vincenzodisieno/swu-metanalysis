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
		y: (value) =>
			span > 0
				? box.height - box.padY - ((value - min) / span) * innerHeight
				: box.height - box.padY - innerHeight / 2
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
	let open = false;

	values.forEach((value, index) => {
		if (value === null) {
			open = false;
			return;
		}
		parts.push(`${open ? 'L' : 'M'}${scale.x(index)} ${scale.y(value)}`);
		open = true;
	});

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
