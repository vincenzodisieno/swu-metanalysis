import type { RequestHandler } from './$types';

/**
 * What this site is for is public; who uses it is not.
 *
 * A route rather than a file in `static/`, for one reason: the `Sitemap:` line
 * has to be an absolute address, and the origin is not known when the image is
 * built - the same artifact is served from a dev machine and from its own
 * domain.
 *
 * The paths below either need an account or belong to one person, so a crawler
 * that follows them indexes a sign-in form. Everything else - the meta, the
 * tournaments, the decklists, the players, the catalog - is open on purpose and
 * is what the site exists to show.
 */
const CLOSED = [
	'/login',
	'/signup',
	'/forgot-password',
	'/reset-password/',
	'/verify-email/',
	'/invite/',
	'/unsubscribe/',
	'/dashboard',
	'/users',
	'/roles',
	'/permissions',
	'/sign-ins',
	'/jobs',
	// The list is behind a login; each organizer's own page is public.
	'/organizers$',
	'/following',
	'/unresolved-cards',
	'/format-changes',
	// The admin page; the pictures below it are fetched by Instagram.
	'/social$',
	// Drawn on request, a second each, for thousands of players in two languages. The
	// one under a shared link ends in `?wide` and stays open to who draws previews.
	'/*players/*/20*.jpg$'
];

export const GET: RequestHandler = ({ url }) => {
	const body = [
		'User-agent: *',
		'Allow: /',
		'',
		...CLOSED.map((path) => `Disallow: ${path}`),
		'',
		'# A view of a page, not a page: every combination of filters is the same',
		'# content under another address, and the canonical link says which one counts.',
		'Disallow: /*?q=',
		'',
		`Sitemap: ${url.origin}/sitemap.xml`,
		''
	].join('\n');

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
