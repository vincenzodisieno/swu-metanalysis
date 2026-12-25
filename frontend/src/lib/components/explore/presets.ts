import { m } from '$lib/paraglide/messages';
import type { ExploreColumnDimension, ExploreDimension, ExploreMetric } from '$shared/explore';

/** What the page is asked, apart from the scope: the part a ready-made question replaces. */
export type ExploreView = {
	rows: ExploreDimension;
	columns: ExploreColumnDimension | null;
	/** The figure in the cells of a grid, and on the chart of a table read over time. */
	value: ExploreMetric;
	sort: ExploreMetric | null;
	direction: 'asc' | 'desc';
	minMatches: number;
};

export type Preset = { label: () => string; view: ExploreView };

export const DEFAULT_VIEW: ExploreView = {
	rows: 'deck',
	columns: null,
	value: 'winPercentage',
	sort: null,
	direction: 'desc',
	minMatches: 0
};

/** The questions no other page answers, one tap each; the scope stays the reader's. */
export const PRESETS: Preset[] = [
	{
		label: m.explore_preset_sizes,
		view: { ...DEFAULT_VIEW, rows: 'leader', columns: 'size', minMatches: 100 }
	},
	{
		label: m.explore_preset_weeks,
		view: { ...DEFAULT_VIEW, columns: 'week', value: 'share' }
	},
	{
		label: m.explore_preset_bases,
		view: { ...DEFAULT_VIEW, rows: 'leader', columns: 'base', minMatches: 100 }
	},
	{
		label: m.explore_preset_cards_against,
		view: { ...DEFAULT_VIEW, rows: 'card', columns: 'opponentLeader', minMatches: 300 }
	},
	{
		label: m.explore_preset_cards_cut,
		view: { ...DEFAULT_VIEW, rows: 'card', sort: 'conversionLift', minMatches: 300 }
	},
	{
		label: m.explore_preset_countries,
		view: { ...DEFAULT_VIEW, rows: 'leader', columns: 'country', value: 'share' }
	},
	{
		label: m.explore_preset_players,
		view: { ...DEFAULT_VIEW, rows: 'player', sort: 'winPercentage', minMatches: 10 }
	},
	{
		label: m.explore_preset_organizers,
		view: { ...DEFAULT_VIEW, rows: 'organizer', sort: 'tournaments' }
	}
];

/**
 * What to look at once a row has become a filter: the same rows would now be one line.
 */
export const NEXT_ROWS: Record<ExploreDimension, ExploreDimension> = {
	deck: 'opponent',
	leader: 'base',
	base: 'leader',
	aspect: 'base',
	leaderAspects: 'leader',
	card: 'deck',
	opponent: 'deck',
	opponentLeader: 'deck',
	player: 'deck',
	set: 'deck',
	format: 'deck',
	month: 'deck',
	week: 'deck',
	country: 'deck',
	organizer: 'deck',
	type: 'deck',
	size: 'deck',
	finish: 'deck'
};
