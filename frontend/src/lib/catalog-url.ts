import { COLLECTION_VIEWS, type CollectionView } from '$shared/catalog';
import { decodeListQuery, type ListQuery } from '$shared/list_query';

/**
 * What the catalog is showing, all of it in the address.
 *
 * Four parameters rather than one because they are four different things to a
 * reader sending a link: the tab, the words typed, whose cards, and the filter
 * panel. `q` is the same ListQuery every other list sends; the rest are plain
 * so that `/cards?search=vader` is a link somebody can type.
 */
export type CatalogState = {
	set: string;
	search: string;
	view: CollectionView | '';
	query: ListQuery;
};

export function readCatalogUrl(url: URL): CatalogState {
	const view = url.searchParams.get('view') ?? '';

	return {
		set: url.searchParams.get('set') ?? '',
		search: url.searchParams.get('search') ?? '',
		view: (COLLECTION_VIEWS as readonly string[]).includes(view) ? (view as CollectionView) : '',
		query: decodeListQuery(url.searchParams.get('q') ?? '')
	};
}

/** The same address with the catalog's own parameters replaced, the rest kept. */
export function catalogHref(base: URL, state: CatalogState): URL {
	const next = new URL(base.href);
	const put = (name: string, value: string) =>
		value ? next.searchParams.set(name, value) : next.searchParams.delete(name);

	put('set', state.set);
	put('search', state.search.trim());
	put('view', state.view);
	put(
		'q',
		state.query.filters.length > 0 || state.query.sort.length > 0 ? JSON.stringify(state.query) : ''
	);

	return next;
}
