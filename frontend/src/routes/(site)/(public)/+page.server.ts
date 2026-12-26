import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { apiGet, buildsDocument, defaultQuery, isSignedIn, optionsFrom } from '$lib/server/api';
import { getLocale } from '$lib/paraglide/runtime';
import { decodeListQuery, encodeListQuery } from '$shared/list_query';
import { MOVER_CANDIDATES } from '$lib/movers';
import type { TrendReport } from '$lib/trend';
import { currentWeekend } from '$lib/weekend';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
type Highlights = Registry['meta.meta.card_highlights']['types']['response']['data'];
type Article = Registry['articles.articles.index']['types']['response']['data'][number];
type Pulse = Registry['weeks.weekly.pulse']['types']['response']['data'];
type Following = Registry['following.following.index']['types']['response']['data'];

const LATEST_ARTICLES = '5';
const CARD_HIGHLIGHTS = '4';

/**
 * The home page, which is now the first thing anyone sees - a crawler, a shared
 * link, somebody who typed the address. Five requests in parallel rather than
 * five waits: they answer independent questions and none of them depends on
 * another.
 *
 * The two administrative tiles are deliberately absent. They are gated on a
 * permission, they mean nothing to a reader without one, and fetching them here
 * would mean two calls that answer 401 in front of every visit.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const locale = getLocale();
	const meta = {
		title: m.seo_home_title(),
		description: m.seo_home_description(),
		image: resolve('/og/[kind]/[id]', { kind: 'site', id: 'home' })
	};

	/*
	 * Clicked from another section, the page draws now and fetches for itself -
	 * see buildsDocument. It is the page with the most to fetch, so it is the one
	 * where waiting for the server cost the most.
	 */
	if (!buildsDocument(event)) {
		return {
			q: null,
			locale,
			decks: null,
			trend: null,
			highlights: null,
			articles: null,
			pulse: null,
			following: null,
			meta
		};
	}

	const q = await defaultQuery(event.url, options);

	/** Not by set, or the first Saturday of a release would be empty; see WeekendResults. */
	const scopeQ = encodeListQuery({
		filters: decodeListQuery(q).filters.filter(
			(filter) => filter.field !== 'date' && filter.field !== 'set'
		),
		sort: []
	});

	const [decks, trend, highlights, articles, pulse, following] = await Promise.all([
		apiGet<DeckScore[]>('meta/deck-scores', { ...options, query: { q } }),
		apiGet<TrendReport>('meta/deck-trend', {
			...options,
			query: { q, bucket: 'week', limit: String(MOVER_CANDIDATES) }
		}),
		apiGet<Highlights>('meta/card-highlights', {
			...options,
			query: { q, limit: CARD_HIGHLIGHTS }
		}),
		apiGet<Article[]>('articles', {
			...options,
			query: {
				perPage: LATEST_ARTICLES,
				q: encodeListQuery({
					filters: [{ field: 'locale', operator: 'eq', value: locale }],
					sort: []
				})
			}
		}),
		apiGet<Pulse>('weeks/pulse', {
			...options,
			query: { q: scopeQ, week: currentWeekend().day }
		}),
		isSignedIn(event.cookies)
			? apiGet<Following>('following', { ...options, query: { q } })
			: Promise.resolve(null)
	]);

	return { q, locale, decks, trend, highlights, articles, pulse, following, meta };
};
