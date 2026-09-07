import { m } from '$lib/paraglide/messages';
import { apiGet, defaultQuery, optionsFrom } from '$lib/server/api';
import { baseLocale, cookieName } from '$lib/paraglide/runtime';
import { decodeListQuery, encodeListQuery } from '$shared/list_query';
import { previousWeek, weekRange, weekendOf } from '$shared/weeks';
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
	const q = await defaultQuery(event.url, options);
	const locale = event.cookies.get(cookieName) ?? baseLocale;

	/*
	 * The weekend a reader means by "this weekend", which is not always the one
	 * in the week they are standing in.
	 *
	 * A week runs Monday to Sunday and holds its weekend at the end, so from
	 * Tuesday to Friday the current week's weekend has not happened yet and the
	 * tile would say "nothing on record" for four days running. On those days the
	 * weekend anybody is asking about is the one just gone. Monday belongs to the
	 * new week by the same rule and is still the day the importer is catching up
	 * on the old one, so it looks back and stays live.
	 */
	const today = new Date().toISOString().slice(0, 10);
	const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
	const underway = weekday === 6 || weekday === 0;
	const day = underway ? today : previousWeek(today);
	const week = weekRange(day);
	/*
	 * Narrowed to those days and to nothing else: a weekend fills up across a set
	 * boundary as readily as inside one, and carrying the scope's set filter into
	 * it would empty the tile on the first Saturday of every release.
	 */
	const scopeFilters = decodeListQuery(q).filters.filter(
		(filter) => filter.field !== 'date' && filter.field !== 'set'
	);
	// The pulse takes the week as its own parameter, so its scope must not carry
	// days of its own - two date filters would intersect into nothing.
	const scopeQ = encodeListQuery({ filters: scopeFilters, sort: [] });
	const weekendQ = encodeListQuery({
		filters: [...scopeFilters, { field: 'date', operator: 'between', value: [week.from, week.to] }],
		sort: []
	});

	const [decks, trend, tournaments, highlights, articles, weekend, pulse] = await Promise.all([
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
		weekend: {
			q: weekendQ,
			scopeQ,
			week: day,
			weekend: weekendOf(day),
			report: weekend,
			pulse,
			/*
			 * Live from the Saturday to the Monday: those are the days on which the
			 * archive is still filling in, and a pulsing dot on a Wednesday claims a
			 * liveness the importer does not have.
			 */
			live: underway || weekday === 1
		},
		meta: { title: m.seo_home_title(), description: m.seo_home_description() }
	};
};
