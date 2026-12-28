import { m } from '$lib/paraglide/messages';
import { formatCount } from '$lib/utils';
import type { Registry } from '$api-registry/schema';

export type PlayerYear = Registry['players.players.year']['types']['response']['data'];
export type YearFigure = { value: string; label: string };

/** The year worth looking back at today: from mid December to the end of January. */
export function yearToTell(today = new Date()): number | null {
	const year = today.getFullYear();
	const month = today.getMonth() + 1;
	if (month === 12 && today.getDate() >= FIRST_DAY_TO_TELL) return year;
	if (month === 1) return year - 1;
	return null;
}

/** Six at most, the ones to be proudest of first; what would read as a small thing stays out. */
export function yearFigures(year: PlayerYear): YearFigure[] {
	const figures: YearFigure[] = [];
	const tell = (value: number, from: number, [one, many]: [string, string]) => {
		if (value < from) return;
		figures.push({ value: formatCount(value), label: value === 1 ? one : many });
	};

	tell(year.titles, 1, [m.year_title_one(), m.year_title_many()]);
	tell(year.top8, 1, [m.year_top8_one(), m.year_top8_many()]);
	tell(year.matchWins, 1, [m.year_win_one(), m.year_win_many()]);
	tell(year.events, 1, [m.year_event_one(), m.year_event_many()]);
	tell(year.streak, 3, [m.year_streak(), m.year_streak()]);
	tell(year.countries, 2, [m.year_countries(), m.year_countries()]);
	return figures;
}

/** Null for whoever is not ahead of at least half of the players. */
export function aheadSentence({ ahead }: PlayerYear): string | null {
	const byWins = ahead.matchWins >= ahead.events;
	const share = byWins ? ahead.matchWins : ahead.events;
	if (share < WORTH_SAYING) return null;
	if (share === 100) return byWins ? m.year_most_wins() : m.year_most_events();
	return byWins ? m.year_ahead_wins({ share }) : m.year_ahead_events({ share });
}

/** "#5 su 512" */
export const finishOf = ({ rank, players }: { rank: number; players: number }): string =>
	m.year_finish({ rank, players: formatCount(players) });

const FIRST_DAY_TO_TELL = 15;
/** Percentage of the players left behind. */
const WORTH_SAYING = 50;
