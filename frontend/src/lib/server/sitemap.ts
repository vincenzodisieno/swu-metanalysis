/**
 * The sitemap, split the way the standard requires: an index that names the
 * segments, and one file per 50,000 addresses.
 *
 * The pages a reader filters are deliberately absent - `/meta?q=…` is a view of
 * the standings, not a page of its own, and every combination of filters listed
 * separately is the same content under a thousand addresses. What is listed is
 * what has an identity: the sections themselves, and every tournament, entry
 * and player.
 */
import { locales, localizeHref } from '$lib/paraglide/runtime';

/**
 * How many rows go in one segment.
 *
 * The standard caps a sitemap file at 50,000 addresses, and one row here is one
 * address per language - so the cap is divided by however many languages the
 * site publishes rather than written as a number that silently stops being true
 * when a third is added.
 */
export const SEGMENT_SIZE = Math.floor(50_000 / locales.length);

/**
 * The archetype pages have no id and no segment of their own: they are pairs,
 * they number in the hundreds, and they are the pages a search for a deck name
 * should land on. Listed whole, in the static file's company.
 */
export const ARCHETYPE_PATH = '/meta';

/**
 * The weekly reports, listed whole like the archetypes.
 *
 * They are the pages that accumulate: one a week, each about a weekend somebody
 * may go looking for months later, and none of them ever changes again once the
 * week is closed.
 */
export const WEEK_PATH = '/weekly';

/** Sections with one fixed address each, in the order they matter. */
export const STATIC_PATHS = [
	{ path: '/', priority: '1.0', changefreq: 'daily' },
	{ path: '/meta', priority: '0.9', changefreq: 'daily' },
	{ path: '/matchups', priority: '0.8', changefreq: 'daily' },
	{ path: '/weekly', priority: '0.9', changefreq: 'weekly' },
	{ path: '/meta/prepare', priority: '0.8', changefreq: 'weekly' },
	{ path: '/lists/import', priority: '0.8', changefreq: 'monthly' },
	{ path: '/meta/trend', priority: '0.7', changefreq: 'weekly' },
	{ path: '/explore', priority: '0.7', changefreq: 'weekly' },
	{ path: '/meta/compare', priority: '0.6', changefreq: 'weekly' },
	{ path: '/decklists', priority: '0.8', changefreq: 'daily' },
	{ path: '/tournaments', priority: '0.8', changefreq: 'daily' },
	{ path: '/players', priority: '0.6', changefreq: 'weekly' },
	{ path: '/where', priority: '0.6', changefreq: 'weekly' },
	{ path: '/cards', priority: '0.6', changefreq: 'weekly' },
	{ path: '/changes', priority: '0.7', changefreq: 'weekly' },
	{ path: '/method', priority: '0.7', changefreq: 'monthly' },
	{ path: '/missions', priority: '0.4', changefreq: 'monthly' },
	{ path: '/news', priority: '0.5', changefreq: 'weekly' },
	{ path: '/releases', priority: '0.4', changefreq: 'weekly' },
	{ path: '/feedback', priority: '0.3', changefreq: 'weekly' },
	{ path: '/about', priority: '0.5', changefreq: 'monthly' },
	{ path: '/privacy', priority: '0.2', changefreq: 'monthly' }
] as const;

/** Where each resource's rows live in the frontend's own address space. */
export const RESOURCE_PATHS = {
	tournaments: '/tournaments',
	entries: '/entries',
	players: '/players',
	cards: '/cards'
} as const;

export type SitemapResource = keyof typeof RESOURCE_PATHS;

const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/$/, '') : path);

const escape = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * One `<url>` per language, each naming every language including itself.
 *
 * That repetition is the format: a search engine reads the alternates off
 * whichever entry it happens to crawl, so an entry that only points outward
 * leaves the others orphaned. It is the sitemap's half of the `hreflang` tags
 * the pages carry.
 */
export function urlset(
	entries: {
		/** The route, without a locale prefix and without an origin. */
		path: string;
		lastmod?: string | null;
		priority?: string;
		changefreq?: string;
	}[],
	origin: string
) {
	const body = entries
		.flatMap((entry) => {
			const alternates = locales.map((locale) => ({
				locale,
				// The trailing slash is trimmed because SvelteKit redirects `/it/` to
				// `/it`, and a sitemap should name the address that answers rather
				// than the one that forwards to it.
				href: `${origin}${trimSlash(localizeHref(entry.path, { locale }))}`
			}));

			return alternates.map((self) =>
				[
					'\t<url>',
					`\t\t<loc>${escape(self.href)}</loc>`,
					entry.lastmod ? `\t\t<lastmod>${entry.lastmod}</lastmod>` : null,
					entry.changefreq ? `\t\t<changefreq>${entry.changefreq}</changefreq>` : null,
					entry.priority ? `\t\t<priority>${entry.priority}</priority>` : null,
					...alternates.map(
						(other) =>
							`\t\t<xhtml:link rel="alternate" hreflang="${other.locale}" href="${escape(other.href)}"/>`
					),
					'\t</url>'
				]
					.filter(Boolean)
					.join('\n')
			);
		})
		.join('\n');

	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`;
}

export function sitemapindex(locations: string[]) {
	const body = locations
		.map((loc) => `\t<sitemap>\n\t\t<loc>${escape(loc)}</loc>\n\t</sitemap>`)
		.join('\n');

	return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

export const xml = (body: string) =>
	new Response(body, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			// Rebuilt after an import, which happens daily at most.
			'cache-control': 'public, max-age=3600'
		}
	});
