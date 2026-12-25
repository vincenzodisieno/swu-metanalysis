import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
import { getLocale } from '$lib/paraglide/runtime';
import { encodeListQuery } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Article = Registry['articles.articles.index']['types']['response']['data'][number];

const PER_PAGE = '30';

const inLocale = (locale: string) =>
	encodeListQuery({ filters: [{ field: 'locale', operator: 'eq', value: locale }], sort: [] });

/**
 * The reader's language, then English - the same two steps the page took on its
 * own, moved to where they happen before the document is sent.
 *
 * The publisher translates most pieces but not all of them, and not at the same
 * time: a preview goes up in English first and in Italian a day or two later.
 * An Italian reader on the day of a release would otherwise be told there is no
 * news, on the one day there certainly is.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	// The address names the language. The cookie is only the last one chosen, and a first
	// visit has none: read from there, /it/news opened in English.
	const locale = getLocale();
	// The same on every exit below: what the page is does not depend on which
	// language answered.
	const meta = { title: m.seo_news_title(), description: m.seo_news_description() };

	const own = await apiGet<Article[]>('articles', {
		...options,
		query: { perPage: PER_PAGE, q: inLocale(locale) }
	});

	if (own === null) return { locale, articles: null, fellBack: false, meta };
	if (own.length > 0 || locale === 'en') return { locale, articles: own, fellBack: false, meta };

	const english = await apiGet<Article[]>('articles', {
		...options,
		query: { perPage: PER_PAGE, q: inLocale('en') }
	});

	return {
		locale,
		articles: english ?? [],
		fellBack: (english?.length ?? 0) > 0,
		meta
	};
};
