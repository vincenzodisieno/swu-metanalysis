import type { Registry } from '$api-registry/schema';

export type TrendReport = Registry['meta.meta.deck_trend']['types']['response']['data'];
export type TrendDeck = TrendReport['decks'][number];
export type TrendPoint = TrendDeck['points'][number];

/**
 * One figure of a deck in every period of the report, `absent` where it was not played.
 *
 * The API leaves those periods out; a line drawn straight from its points would join two
 * weekends a month apart as if nothing had happened in between.
 */
export function seriesOf(
	deck: TrendDeck,
	periods: string[],
	read: (point: TrendPoint) => number | null,
	absent: number | null = null
): (number | null)[] {
	const byPeriod = new Map(deck.points.map((point) => [point.bucket, point]));
	return periods.map((period) => {
		const point = byPeriod.get(period);
		return point ? read(point) : absent;
	});
}
