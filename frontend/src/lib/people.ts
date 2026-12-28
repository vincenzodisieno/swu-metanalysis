import { m } from '$lib/paraglide/messages';
import { api } from '$lib/services/client';
import type { Registry } from '$api-registry/schema';

export type Person =
	Registry['search.search.index']['types']['response']['data']['players'][number];

/** The players a name being typed could be, for an `Autocomplete`. */
export async function findPeople(text: string): Promise<Person[]> {
	if (text.trim().length < SHORTEST_NAME) return [];
	const [result, error] = await api.request('search.search.index', { query: { text } }).safe();
	return error ? [] : result.data.players;
}

export const personLabel = (person: Person): string =>
	m.following_person({ name: person.name, entries: person.entries });

const SHORTEST_NAME = 2;
