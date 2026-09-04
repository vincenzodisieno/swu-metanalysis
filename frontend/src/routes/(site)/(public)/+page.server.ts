import { m } from '$lib/paraglide/messages';
import { apiGet, defaultQuery, optionsFrom } from '$lib/server/api';
import { baseLocale, cookieName } from '$lib/paraglide/runtime';
import { encodeListQuery } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
type Trend = Registry['meta.meta.deck_trend']['types']['response']['data'];
type Highlights = Registry['meta.meta.card_highlights']['types']['response']['data'];
type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];
type Article = Registry['articles.articles.index']['types']['response']['data'][number];

const RECENT_TOURNAMENTS = '7';
const LATEST_ARTICLES = '7';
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
	const q = await defaultQuery(event.url, options);
	const locale = event.cookies.get(cookieName) ?? baseLocale;

	const [decks, trend, tournaments, highlights, articles] = await Promise.all([
		apiGet<DeckScore[]>('meta/deck-scores', { ...options, query: { q } }),
		apiGet<Trend>('meta/deck-trend', { ...options, query: { q, bucket: 'week' } }),
		apiGet<Tournament[]>('tournaments', {
			...options,
			query: { q, perPage: RECENT_TOURNAMENTS }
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
		})
	]);

	return {
		q,
		locale,
		decks,
		trend,
		tournaments,
		highlights,
		articles,
		meta: { title: m.seo_home_title(), description: m.seo_home_description() }
	};
};
