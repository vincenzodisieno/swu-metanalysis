import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { apiGet, buildsDocument, defaultQuery, optionsFrom } from '$lib/server/api';
import { baseLocale, cookieName } from '$lib/paraglide/runtime';
import { decodeListQuery, encodeListQuery } from '$shared/list_query';
import { previousWeek, weekRange } from '$shared/weeks';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
type Trend = Registry['meta.meta.deck_trend']['types']['response']['data'];
type Highlights = Registry['meta.meta.card_highlights']['types']['response']['data'];
type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];
type Article = Registry['articles.articles.index']['types']['response']['data'][number];
type Coverage = Registry['meta.meta.coverage']['types']['response']['data'];
type Pulse = Registry['weeks.weekly.pulse']['types']['response']['data'];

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
	const locale = event.cookies.get(cookieName) ?? baseLocale;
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
			tournaments: null,
			highlights: null,
			articles: null,
			weekend: { report: null, pulse: null },
			meta
		};
	}

	const q = await defaultQuery(event.url, options);

	/*
	 * The weekend a reader means by "this weekend", which is not always the one
	 * in the week they are standing in - a week holds its weekend at the end, so
	 * from Tuesday to Friday the current one has not happened yet. The same rule
	 * WeekendLive applies for itself; here it only decides what to prefetch.
	 */
	const today = new Date().toISOString().slice(0, 10);
	const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
	const day = weekday === 6 || weekday === 0 ? today : previousWeek(today);
	const week = weekRange(day);

	const scopeFilters = decodeListQuery(q).filters.filter(
		(filter) => filter.field !== 'date' && filter.field !== 'set'
	);
	const scopeQ = encodeListQuery({ filters: scopeFilters, sort: [] });
	const weekendQ = encodeListQuery({
		filters: [...scopeFilters, { field: 'date', operator: 'between', value: [week.from, week.to] }],
		sort: []
	});

	const [decks, trend, tournaments, highlights, articles, coverage, pulse] = await Promise.all([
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
		}),
		apiGet<Coverage>('meta/coverage', { ...options, query: { q: weekendQ } }),
		apiGet<Pulse>('weeks/pulse', { ...options, query: { q: scopeQ, week: day } })
	]);

	return {
		q,
		locale,
		decks,
		trend,
		tournaments,
		highlights,
		articles,
		weekend: { report: coverage, pulse },
		meta
	};
};
