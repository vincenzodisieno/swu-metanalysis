import { m } from '$lib/paraglide/messages';
import type { ListSort } from '$shared/list_query';
import type { MetaColumn } from './MetaTable.svelte';

/** What each figure of the standings is called, on the table and in its controls. */
export const META_COLUMN_LABELS: Record<MetaColumn, () => string> = {
	relevance: m.meta_relevance,
	meta: m.meta_share,
	win: m.meta_win_rate,
	metaWin: m.meta_meta_win_rate,
	conversion: m.meta_conversion,
	games: m.meta_game_win_rate,
	record: m.meta_record,
	matches: m.meta_matches
};

/**
 * The share drawn where there is room for one: relevance where it gives the order, or the
 * list would read as unsorted, and the plain share everywhere else.
 */
export const shareShown = (sort: ListSort[]): 'relevance' | 'meta' =>
	sort[0]?.field === 'relevance' ? 'relevance' : 'meta';
