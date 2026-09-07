import { api } from '$lib/services/client';
import { cardKey, cardNameKey } from '$shared/cards';

/**
 * Card art, resolved by name and card type.
 *
 * The backend serves one compact index of every printing; this loads it once
 * per session and answers from memory afterwards. A decklist view renders
 * sixty cards, so a request per card is not an option. The index carries the
 * picture's address rather than a set and number to build one from: the
 * publisher hashes its file names, so there is nothing to derive.
 *
 * Type matters as much as the name. Dozens of characters are printed as both a
 * Leader and a Unit, so a name alone would put the unit's art where the
 * leader belongs. And "Vigilance" is an Event with no Base of that name, while
 * being one of the aspect buckets the base column uses - asking for a Base
 * there has to come back empty rather than showing the event.
 *
 * The key normalisation lives backend-side (`$shared/cards`) because both
 * sides have to agree on it: decklists write "Name | Subtitle" while standings
 * write "Name, Subtitle".
 */
export type CardType = 'Leader' | 'Base' | 'Unit' | 'Event' | 'Upgrade';

type ArtEntry = { front: string; back: string | null; type: string };

function createCardArtState() {
	let index = $state<Record<string, ArtEntry[]> | null>(null);
	let inFlight: Promise<void> | null = null;

	function load(): Promise<void> {
		if (inFlight) return inFlight;
		inFlight = api
			.request('cards.cards.art', {})
			.safe()
			.then(([result, error]) => {
				// A plain record, not a Map: it is built once and then only read, so
				// reassigning it is what makes the lookups reactive.
				const map: Record<string, ArtEntry[]> = {};
				if (!error) {
					for (const entry of result.data) {
						const list = map[entry.k] ?? [];
						list.push({ front: entry.f, back: entry.b, type: entry.t });
						map[entry.k] = list;
					}
				}
				// An empty index simply means every lookup misses and callers fall
				// back, which is the same path a card with no printing takes.
				index = map;
			});
		return inFlight;
	}

	function lookup(label: string | null | undefined, type?: CardType): ArtEntry | null {
		if (!label || !index) return null;
		// The name alone is the second try, not the first, and the index only
		// carries it where it reaches a single printing - so a subtitle the
		// catalog spells wrong still draws its card, and a name two leaders
		// share still draws nothing rather than the wrong one.
		const candidates = index[cardKey(label)] ?? index[cardNameKey(label)];
		if (!candidates || candidates.length === 0) return null;
		// With a type asked for, a miss is a miss: falling back to another type
		// is how an event ends up standing in for a base.
		if (type) return candidates.find((entry) => entry.type === type) ?? null;
		return candidates[0];
	}

	return {
		/** Safe to call from several components; only the first one fetches. */
		load,
		get ready() {
			return index !== null;
		},
		/** Front face, or null when nothing of that name and type is printed. */
		front(label: string | null | undefined, type?: CardType): string | null {
			return lookup(label, type)?.front ?? null;
		},
		/** Deployed side of a leader, when it has one. */
		back(label: string | null | undefined, type?: CardType): string | null {
			return lookup(label, type)?.back ?? null;
		},
		/**
		 * What kind of card a bare name turns out to be.
		 *
		 * For the callers that are handed a name and nothing else - a ban list
		 * names a card, not a type - and have to shape the frame around it: a
		 * leader's art is landscape and every other card's is portrait, so a
		 * single aspect ratio squashes one of the two.
		 */
		typeOf(label: string | null | undefined): CardType | null {
			return (lookup(label)?.type as CardType | undefined) ?? null;
		}
	};
}

export const cardArtState = createCardArtState();
