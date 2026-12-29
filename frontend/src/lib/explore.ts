import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import { archetypePath } from '$lib/archetype';
import { dayMonth, localDate } from '$lib/chart';
import { heatStyle, volumeStyle } from '$lib/heat';
import { resolve } from '$lib/paths';
import { formatCount } from '$lib/utils';
import {
	FINISH_BANDS,
	SIZE_BANDS,
	type ExploreDimension,
	type ExploreMetric
} from '$shared/explore';
import type { ListFilter } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import { decimal, percent } from '$lib/figures';

export type ExploreReport = Registry['explore.explore.index']['types']['response']['data'];
export type ExploreRow = ExploreReport['rows'][number];
export type ExploreColumn = ExploreReport['columns'][number];
export type ExploreFigures = ExploreReport['total'];
export type ExploreGroup = Pick<
	ExploreColumn,
	'key' | 'label' | 'leader' | 'base' | 'aspect' | 'id'
>;

export const DIMENSION_LABELS: Record<ExploreDimension, () => string> = {
	deck: m.explore_dimension_deck,
	leader: m.explore_dimension_leader,
	base: m.explore_dimension_base,
	aspect: m.explore_dimension_aspect,
	leaderAspects: m.explore_dimension_leader_aspects,
	card: m.explore_dimension_card,
	opponent: m.explore_dimension_opponent,
	opponentLeader: m.explore_dimension_opponent_leader,
	player: m.explore_dimension_player,
	set: m.explore_dimension_set,
	format: m.explore_dimension_format,
	month: m.explore_dimension_month,
	week: m.explore_dimension_week,
	country: m.explore_dimension_country,
	organizer: m.explore_dimension_organizer,
	type: m.explore_dimension_type,
	size: m.explore_dimension_size,
	finish: m.explore_dimension_finish
};

export const METRIC_LABELS: Record<ExploreMetric, () => string> = {
	entries: m.explore_metric_entries,
	share: m.explore_metric_share,
	players: m.explore_metric_players,
	tournaments: m.explore_metric_tournaments,
	matches: m.explore_metric_matches,
	winPercentage: m.explore_metric_win,
	rawWinPercentage: m.explore_metric_raw_win,
	matchWinPercentage: m.explore_metric_match_win,
	conversionLift: m.explore_metric_cut,
	top8: m.explore_metric_top8,
	titles: m.explore_metric_titles
};

/** A figure as the tables write it. A dash is "nothing to say", which is not zero. */
export function metricText(metric: ExploreMetric, value: number | null, decimals = 1): string {
	if (value === null) return '—';
	if (metric === 'conversionLift') return m.explore_lift({ lift: decimal(value, 2) });
	if (PERCENTAGES.includes(metric)) return percent(value, decimals);
	return formatCount(value);
}

/**
 * A cell's tint. A rate is judged against even and a count against the biggest beside it;
 * a raw rate takes the colour of the corrected one, or three lucky matches would be the
 * greenest cell on the page.
 */
export function metricStyle(metric: ExploreMetric, figures: ExploreFigures, peak: number): string {
	if (metric === 'conversionLift') {
		const lift = figures.conversionLift;
		return lift === null ? '' : heatStyle(50 + (lift - 1) * POINTS_PER_LIFT);
	}
	if (RATES.includes(metric)) {
		return figures.winPercentage === null ? '' : heatStyle(figures.winPercentage);
	}
	return volumeStyle(figures[metric] ?? 0, peak);
}

/** How much of the sample stands behind a figure, printed small under it. */
export function sampleOf(metric: ExploreMetric, figures: ExploreFigures): string | null {
	if (RATES.includes(metric)) return formatCount(figures.matches);
	if (metric === 'share' || metric === 'conversionLift') return formatCount(figures.entries);
	return null;
}

const RATES: readonly ExploreMetric[] = ['winPercentage', 'rawWinPercentage', 'matchWinPercentage'];
const PERCENTAGES: readonly ExploreMetric[] = [...RATES, 'share'];
/** Twice the expected cut rate is as remarkable as winning 59% of the games. */
const POINTS_PER_LIFT = 9;

/** What a group is called; the server names months, weeks and bands by a sortable code. */
export function groupName(dimension: ExploreDimension, group: ExploreGroup): string {
	const { label } = group;
	switch (dimension) {
		case 'month':
			return monthName(label);
		case 'week': {
			const start = localDate(label);
			return start ? dayMonth(start) : label;
		}
		case 'size':
			return sizeName(Number(label));
		case 'finish':
			return finishName(label);
		default:
			return label === '' || label === 'Unknown' ? m.explore_unknown() : label;
	}
}

function monthName(code: string): string {
	const start = localDate(`${code}-01`);
	return start ? start.toLocaleDateString(getLocale(), { month: 'short', year: 'numeric' }) : code;
}

function sizeName(end: number): string {
	const position = SIZE_BANDS.findIndex((band) => band === end);
	if (position < 0) return m.explore_size_over({ end: SIZE_BANDS[SIZE_BANDS.length - 1] });
	if (position === 0) return m.explore_size_up_to({ end });
	return m.explore_size_between({ start: SIZE_BANDS[position - 1] + 1, end });
}

function finishName(label: string): string {
	if (label === '') return m.explore_finish_none();
	const position = FINISH_BANDS.findIndex((band) => band === Number(label));
	if (position < 0) return m.explore_finish_over({ end: FINISH_BANDS[FINISH_BANDS.length - 1] });
	if (position === 0) return m.explore_finish_first();
	return m.explore_finish_between({
		start: FINISH_BANDS[position - 1] + 1,
		end: FINISH_BANDS[position]
	});
}

/** The page a group has of its own, for the kinds that have one. */
export function groupHref(dimension: ExploreDimension, group: ExploreGroup): string | null {
	const { leader, base, id } = group;
	switch (dimension) {
		case 'deck':
		case 'opponent':
			return leader && base ? archetypePath(leader, base) : null;
		case 'player':
			return id ? resolve('/(site)/(public)/players/[id]', { id: String(id) }) : null;
		case 'organizer':
			return id ? resolve('/(site)/(public)/organizers/[id]', { id: String(id) }) : null;
		case 'card':
			return id ? resolve('/(site)/(public)/cards/[id]', { id: String(id) }) : null;
		default:
			return null;
	}
}

/**
 * The filters that keep one group and nothing else, or none where the bar cannot say it:
 * there is no filter for a room's size.
 */
export function filtersFor(dimension: ExploreDimension, group: ExploreGroup): ListFilter[] {
	const { label, leader, base } = group;
	const only = (field: string, value: string): ListFilter[] =>
		value === '' ? [] : [{ field, operator: 'eq', value }];

	switch (dimension) {
		case 'deck':
			return [...only('leaderLabel', leader), ...only('baseArchetype', base)];
		case 'leader':
			return only('leaderLabel', leader);
		case 'base':
			return only('baseArchetype', base);
		case 'opponent':
			return [...only('oppLeader', leader), ...only('oppBase', base)];
		case 'opponentLeader':
			return only('oppLeader', leader);
		case 'card':
			return label === '' ? [] : [{ field: 'withCard', operator: 'in', value: [label] }];
		case 'player':
			return only('playerName', label);
		case 'set':
		case 'format':
		case 'country':
		case 'type':
			return only(dimension, label);
		case 'month':
			return between(`${label}-01`, lastDayOfMonth(label));
		case 'week':
			return between(label, daysAfter(label, 6));
		default:
			return [];
	}
}

const between = (from: string, to: string): ListFilter[] => [
	{ field: 'date', operator: 'between', value: [from, to] }
];

function lastDayOfMonth(month: string): string {
	const [year, number] = month.split('-').map(Number);
	return isoDay(new Date(Date.UTC(year, number, 0)));
}

function daysAfter(day: string, count: number): string {
	const date = new Date(`${day}T00:00:00Z`);
	date.setUTCDate(date.getUTCDate() + count);
	return isoDay(date);
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);
