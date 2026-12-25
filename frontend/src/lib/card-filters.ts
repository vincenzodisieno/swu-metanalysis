import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import type { FilterDescriptor, FilterOption } from '$lib/list-query.svelte';

/**
 * What a list is made of: its leader, its base as the standings group it, and the cards it
 * does or does not play. Card names rather than ids go in the address, so that a link says
 * what it opens.
 */
export function cardFilters(options?: { pinned?: boolean }): FilterDescriptor[] {
	const pinned = options?.pinned ?? false;
	return [
		{
			field: 'leaderLabel',
			label: m.decklists_leader(),
			anyLabel: m.decklists_any_leader(),
			pinned,
			type: 'autocomplete',
			fetch: searchLeaders
		},
		{
			field: 'baseArchetype',
			label: m.decklists_base(),
			anyLabel: m.decklists_any_base(),
			pinned,
			type: 'autocomplete',
			fetch: searchBases
		},
		{
			field: 'withCard',
			label: m.decklists_with_card(),
			anyLabel: m.decklists_any_card(),
			chip: (card) => m.decklists_chip_with({ card }),
			pinned,
			multiple: true,
			type: 'autocomplete',
			fetch: (search) => searchCards(search)
		},
		{
			field: 'withoutCard',
			label: m.decklists_without_card(),
			chip: (card) => m.decklists_chip_without({ card }),
			multiple: true,
			type: 'autocomplete',
			fetch: (search) => searchCards(search)
		}
	];
}

export const searchLeaders = (search: string) => searchCards(search, 'Leader');

/** The catalog answers with printings; a deck is asked for by the card they share. */
async function searchCards(search: string, types?: string): Promise<FilterOption[]> {
	const [result, error] = await api
		.request('cards.cards.search', { query: { q: search.trim(), types } })
		.safe();
	if (error) return [];
	const names = result.data.map((card) =>
		card.subtitle ? `${card.name}, ${card.subtitle}` : card.name
	);
	return [...new Set(names)].map((name) => ({ value: name, label: name }));
}

/**
 * The base as an archetype: every set prints two common bases per aspect that only hold
 * hit points, and Capital City has to answer with every Vigilance deck.
 */
export async function searchBases(search: string): Promise<FilterOption[]> {
	const [result, error] = await api
		.request('entries.entries.base_archetypes', { query: { q: search.trim() } })
		.safe();
	return error ? [] : result.data.map((name) => ({ value: name, label: name }));
}

export async function searchPlayers(search: string): Promise<FilterOption[]> {
	if (search.trim().length < 2) return [];
	const [result, error] = await api
		.request('search.search.index', { query: { text: search.trim() } })
		.safe();
	if (error) return [];
	return result.data.players.map((player) => ({ value: player.name, label: player.name }));
}
