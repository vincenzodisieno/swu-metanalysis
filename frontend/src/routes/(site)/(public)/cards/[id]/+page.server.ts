import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { breadcrumbs } from '$lib/server/structured-data';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type CardDetail = Registry['cards.cards.show']['types']['response']['data'];
type Printing = Registry['cards.cards.printings']['types']['response']['data'][number];

/**
 * One card, at an address of its own.
 *
 * The catalog has always been able to show a card and never able to link to
 * one: its detail is an overlay over a grid, so a card had no URL to send
 * anybody, nothing to point a decklist row at, and nothing for a search engine
 * to hold. Missing means missing - a 404 rather than an empty frame.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	// Every printing too, so the version a catalog tile was opened on is drawn
	// from the first paint rather than swapped in over the plain one.
	const [card, printings] = await Promise.all([
		apiGet<CardDetail>(`cards/${event.params.id}`, options),
		apiGet<Printing[]>(`cards/${event.params.id}/printings`, options)
	]);
	if (!card) error(404, 'Not found');

	const title = card.subtitle ? `${card.name} | ${card.subtitle}` : card.name;

	return {
		card,
		printings,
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
