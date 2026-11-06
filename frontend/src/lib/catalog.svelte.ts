import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import {
	CARD_ARENAS,
	CARD_ASPECTS,
	CARD_RARITIES,
	CARD_TYPES,
	type CardFacet,
	type CollectionView
} from '$shared/catalog';
import { printingFamily } from '$shared/star_wars';
import type { Registry } from '$api-registry/schema';

export type CatalogCard = Registry['cards.cards.index']['types']['response']['data'][number];
export type CatalogFacets = Registry['cards.cards.facets']['types']['response']['data'];
export type FacetValue = CatalogFacets[CardFacet][number];
export { catalogHref, readCatalogUrl, type CatalogState } from '$lib/catalog-url';

export type CollectionSummary =
	Registry['collection.collection.summary']['types']['response']['data'];

/*
 * The fixed vocabularies, labelled. Functions rather than constants because a
 * message is read in the language of the moment, and these are built once per
 * render rather than once per module.
 */
export const aspectLabels = (): Record<(typeof CARD_ASPECTS)[number], string> => ({
	Vigilance: m.catalog_aspect_vigilance(),
	Command: m.catalog_aspect_command(),
	Aggression: m.catalog_aspect_aggression(),
	Cunning: m.catalog_aspect_cunning(),
	Heroism: m.catalog_aspect_heroism(),
	Villainy: m.catalog_aspect_villainy()
});

export const typeLabels = (): Record<(typeof CARD_TYPES)[number], string> => ({
	Leader: m.card_type_leader(),
	Base: m.card_type_base(),
	Unit: m.card_type_unit(),
	Event: m.card_type_event(),
	Upgrade: m.card_type_upgrade()
});

export const arenaLabels = (): Record<(typeof CARD_ARENAS)[number], string> => ({
	Ground: m.catalog_arena_ground(),
	Space: m.catalog_arena_space()
});

export const rarityLabels = (): Record<(typeof CARD_RARITIES)[number], string> => ({
	Common: m.catalog_rarity_common(),
	Uncommon: m.catalog_rarity_uncommon(),
	Rare: m.catalog_rarity_rare(),
	Special: m.catalog_rarity_special(),
	Legendary: m.catalog_rarity_legendary()
});

/**
 * The versions worth a button: the four a collector asks for by name. The
 * prize tiers are versions too, but there are dozens of them, and they are
 * what the set tabs and headings already sort out.
 */
export const VERSIONS = ['Standard', 'Showcase', 'Prestige', 'Weekly Play'] as const;

export const versionLabels = (): Record<(typeof VERSIONS)[number], string> => ({
	Standard: m.catalog_version_standard(),
	Showcase: m.catalog_version_showcase(),
	Prestige: m.catalog_version_prestige(),
	'Weekly Play': m.catalog_version_weekly()
});

export type CatalogFinish = NonNullable<CatalogCard['finishes']>[number];

/**
 * The printings Count copies offers under one tile, each named inside it.
 *
 * "Foil" under the Standard tile rather than "Standard Foil": the tile already
 * says which version it is, and a row has a third of a phone-width column to
 * name the finish in. Two printings that would read the same - one promo in two
 * sets - get their set and number, so neither row is ambiguous.
 */
export function tileFinishes(card: CatalogCard): (CatalogFinish & { label: string })[] {
	const finishes: CatalogFinish[] =
		card.finishes ??
		(card.printingId === null
			? []
			: [
					{
						id: card.printingId,
						variantType: card.variantType ?? 'Standard',
						set: card.set,
						number: card.number
					}
				]);
	const family = printingFamily(card.variantType ?? 'Standard');
	// The plain printing is named the way the card page's version strip names it.
	const short = (variant: string) =>
		variant === 'Standard'
			? m.catalog_printing_normal()
			: variant === family
				? variant
				: variant.replace(family, '').replace(/\s+/g, ' ').trim() || variant;

	return finishes.map((finish) => {
		const label = short(finish.variantType);
		const twin = finishes.some(
			(other) => other.id !== finish.id && short(other.variantType) === label
		);
		return { ...finish, label: twin ? `${label} · ${finish.set} ${finish.number}` : label };
	});
}

export const viewLabels = (): Record<CollectionView | '', string> => ({
	'': m.catalog_view_all(),
	owned: m.catalog_view_owned(),
	missing: m.catalog_view_missing(),
	playset: m.catalog_view_playset(),
	lent: m.catalog_view_lent(),
	borrowed: m.catalog_view_borrowed()
});

/**
 * Traits, keywords and artists, fetched once per language and kept.
 *
 * The filter panel offers them as type-to-search lists and the facet pages
 * read their labels from them; both would otherwise ask the same question.
 */
function createFacetsState() {
	let byLocale = $state<Record<string, CatalogFacets>>({});
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- requests in flight, never drawn; nothing renders from this map
	const inFlight = new Map<string, Promise<void>>();

	function load(): Promise<void> {
		const locale = getLocale();
		if (byLocale[locale]) return Promise.resolve();
		const pending = inFlight.get(locale);
		if (pending) return pending;

		const request = api
			.request('cards.cards.facets', {})
			.safe()
			.then(([result, error]) => {
				if (!error) byLocale = { ...byLocale, [locale]: result.data };
				inFlight.delete(locale);
			});
		inFlight.set(locale, request);
		return request;
	}

	return {
		load,
		get current(): CatalogFacets | null {
			return byLocale[getLocale()] ?? null;
		}
	};
}

export const facetsState = createFacetsState();

/** Type-to-search over a facet the client already holds. */
export function searchFacet(values: FacetValue[] | undefined, search: string): FacetValue[] {
	const needle = search.trim().toLowerCase();
	const all = values ?? [];
	const hits = needle
		? all.filter(
				(row) =>
					row.label.toLowerCase().includes(needle) || row.value.toLowerCase().includes(needle)
			)
		: all;
	// The commonest first: the one somebody is looking for is rarely the
	// alphabetical first of fifty-nine.
	return [...hits].sort((a, b) => b.count - a.count).slice(0, 50);
}
