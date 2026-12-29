import { m } from '$lib/paraglide/messages';
import type { ListSort } from '$shared/list_query';
import type { MetaColumn } from './MetaTable.svelte';

/** What each figure of the standings is called, on the table and in its controls. */
export const META_COLUMN_LABELS: Record<MetaColumn, () => string> = {
	relevance: m.meta_relevance,
	win: m.meta_win_rate,
	metaWin: m.meta_meta_win_rate,
	conversion: m.meta_conversion,
	matchWin: m.meta_match_win_rate,
	record: m.meta_record,
	matches: m.meta_matches,
	meta: m.meta_share
};

/**
 * The share drawn where there is room for one: relevance, which says what is played now, and
 * the plain share only where it gives the order, or the list would read as unsorted.
 */
export const shareShown = (sort: ListSort[]): 'relevance' | 'meta' =>
	sort[0]?.field === 'meta' ? 'meta' : 'relevance';
