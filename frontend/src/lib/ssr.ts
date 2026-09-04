/**
 * Whether the browser still has to fetch what the server already sent.
 *
 * Every public page now arrives with its first answer in the document, and then
 * mounts a component whose effect fetches that same answer again. This is what
 * stops the second one: the page hands over the `q` the server computed, and
 * the first client fetch is skipped when it would ask the identical question.
 *
 * Only the first. A reader who moves a filter, or a signed-in one whose stored
 * scope differs from the default the server used, asks a different question and
 * has to be answered - so the seed is spent on the first check either way.
 */
export function createServerSeed(serverQuery: string | null) {
	let pending = serverQuery !== null;

	return {
		/** True when the server's answer already covers this query. */
		covers(param: string): boolean {
			const hit = pending && param === serverQuery;
			pending = false;
			return hit;
		}
	};
}

/**
 * How many rows a server load fetches for a list page.
 *
 * The same number InfiniteTable asks for in its first batch: fetch fewer and
 * the table immediately asks again for rows it was one short of, fetch more and
 * the extra ones are thrown away by the first reset.
 */
export const LIST_PAGE_SIZE = 30;
