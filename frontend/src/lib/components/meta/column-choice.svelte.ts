import { META_COLUMNS, type MetaColumn } from './MetaTable.svelte';

const STORE = 'meta.columns.v2';

const DEFAULT: MetaColumn[] = ['relevance', 'meta', 'win', 'metaWin', 'conversion', 'matches'];

/**
 * Which figures the standings carry, and the reader's say in it.
 *
 * Somebody building for a qualifier wants the cut, somebody testing a matchup wants
 * the record and the games. Kept in this browser rather than on the account: it is
 * about how one page looks, and storing it on the server would mean a request before
 * the table can be drawn.
 */
export function createColumnChoice() {
	let chosen = $state<MetaColumn[]>(DEFAULT);

	$effect(() => {
		// Reading storage can throw outright in a locked-down browser, and a table that
		// does not draw because of a preference is worse than one with the usual columns.
		try {
			const stored = JSON.parse(localStorage.getItem(STORE) ?? 'null') as string[] | null;
			const known = META_COLUMNS.filter((key) => stored?.includes(key));
			if (known.length > 0) chosen = known;
		} catch {
			// The default stands.
		}
	});

	return {
		get current() {
			return chosen;
		},
		set(keys: string[]) {
			chosen = META_COLUMNS.filter((key) => keys.includes(key));
			try {
				localStorage.setItem(STORE, JSON.stringify(chosen));
			} catch {
				// Nothing to do: the choice holds for this visit.
			}
		}
	};
}
