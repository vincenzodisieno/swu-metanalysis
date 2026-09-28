import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { breadcrumbs } from '$lib/server/structured-data';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type CardDetail = Registry['cards.cards.show']['types']['response']['data'];

/**
 * One card, at an address of its own.
 *
 * The catalog has always been able to show a card and never able to link to
 * one: its detail is an overlay over a grid, so a card had no URL to send
 * anybody, nothing to point a decklist row at, and nothing for a search engine
 * to hold. Missing means missing - a 404 rather than an empty frame.
 */
export const load: PageServerLoad = async (event) => {
	const card = await apiGet<CardDetail>(`cards/${event.params.id}`, optionsFrom(event));
	if (!card) error(404, 'Not found');

	const title = card.subtitle ? `${card.name} | ${card.subtitle}` : card.name;

	return {
		card,
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.catalog_title(), path: '/cards' },
				{ name: title, path: `/cards/${card.id}` }
			])
		],
		meta: {
			title: m.seo_card_title({ card: title }),
			description: m.seo_card_description({
				card: title,
				set: card.setName ?? card.set
			})
		}
	};
};
