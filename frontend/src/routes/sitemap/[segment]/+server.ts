import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import {
	ARCHETYPE_PATH,
	WEEK_PATH,
	RESOURCE_PATHS,
	SEGMENT_SIZE,
	STATIC_PATHS,
	urlset,
	xml
} from '$lib/server/sitemap';
import { slug } from '$lib/archetype';
import { CARD_FACETS, type CardFacet } from '$shared/catalog';
import type { SitemapResource } from '$lib/server/sitemap';
import type { RequestHandler } from './$types';

type Row = { id: number; changed: string | null };
type Archetype = { leader: string; base: string; changed: string | null };
type Week = { week: string; weekend: string };

/**
 * One segment, named `<resource>-<page>.xml` - or `static.xml`, which is the
 * handful of sections that have one address each.
 *
 * The name is parsed rather than routed as two parameters because that is how
 * the file is named in the index, and a sitemap's own addresses are the one
 * place where the shape of the URL is dictated from outside.
 */
export const GET: RequestHandler = async (event) => {
	const name = event.params.segment.replace(/\.xml$/, '');

	if (name === 'static') {
		return xml(
			urlset(
				STATIC_PATHS.map((entry) => ({
					path: entry.path,
					changefreq: entry.changefreq,
					priority: entry.priority
				})),
				event.url.origin
			)
		);
	}

	if (name === 'archetypes') {
		const rows = await apiGet<Archetype[]>('sitemap/archetypes', optionsFrom(event));
		if (!rows) error(404, 'Not found');

		return xml(
			urlset(
				rows.map((row) => ({
					path: `${ARCHETYPE_PATH}/${slug(row.leader)}/${slug(row.base)}`,
					lastmod: row.changed,
					changefreq: 'daily',
					priority: '0.7'
				})),
				event.url.origin
			)
		);
	}

	if (name === 'weeks') {
		const rows = await apiGet<Week[]>('weeks', optionsFrom(event));
		if (!rows) error(404, 'Not found');

		return xml(
			urlset(
				rows.map((row) => ({
					// A closed week never changes again, so its own Sunday is its
					// last modification for ever.
					path: `${WEEK_PATH}/${row.week}`,
					lastmod: row.weekend,
					changefreq: 'yearly',
					priority: '0.8'
				})),
				event.url.origin
			)
		);
	}

	if (name === 'card-facets') {
		const facets = await apiGet<Record<CardFacet, { value: string }[]>>(
			'cards/facets',
			optionsFrom(event)
		);
		if (!facets) error(404, 'Not found');

		return xml(
			urlset(
				(Object.keys(CARD_FACETS) as CardFacet[]).flatMap((facet) =>
					facets[facet].map((row) => ({
						path: `/cards/${facet}/${encodeURIComponent(row.value)}`,
						changefreq: 'weekly',
						priority: '0.5'
					}))
				),
				event.url.origin
			)
		);
	}

	const match = /^([a-z]+)-(\d+)$/.exec(name);
	if (!match) error(404, 'Not found');

	const [, resource, page] = match;
	if (!Object.hasOwn(RESOURCE_PATHS, resource)) error(404, 'Not found');

	const rows = await apiGet<Row[]>(`sitemap/${resource}`, {
		...optionsFrom(event),
		query: { page, perPage: String(SEGMENT_SIZE) }
	});
	if (!rows) error(404, 'Not found');

	const base = RESOURCE_PATHS[resource as SitemapResource];

	return xml(
		urlset(
			rows.map((row) => ({ path: `${base}/${row.id}`, lastmod: row.changed })),
			event.url.origin
		)
	);
};
