import { api } from '$lib/services/client';
import { cardKey } from '$shared/cards';

/**
 * Card art, resolved by name.
 *
 * The backend serves one compact index of every printing; this loads it once
 * per session and answers from memory afterwards. A decklist view renders
 * sixty cards, so a request per card is not an option, and the image URLs are
 * derivable from set and number rather than stored.
 *
 * The key normalisation lives backend-side (`$shared/cards`) because both
 * sides have to agree on it: decklists write "Name | Subtitle" while standings
 * write "Name, Subtitle".
 */
const CDN = 'https://cdn.swu-db.com/images/cards';

type ArtEntry = { set: string; number: string; back: boolean };

function createCardArtState() {
	let index = $state<Map<string, ArtEntry> | null>(null);
	let inFlight: Promise<void> | null = null;

	function load(): Promise<void> {
		if (inFlight) return inFlight;
		inFlight = api
			.request('cards.cards.art', {})
			.safe()
			.then(([result, error]) => {
				// An empty index simply means every lookup misses and callers fall
				// back, which is the same path a card with no printing takes.
				index = new Map(
					error
						? []
						: result.data.map((entry) => [
								entry.k,
								{ set: entry.set, number: entry.number, back: entry.back }
							])
				);
			});
		return inFlight;
	}

	function lookup(label: string | null | undefined): ArtEntry | null {
		if (!label || !index) return null;
		return index.get(cardKey(label)) ?? null;
	}

	return {
		/** Safe to call from several components; only the first one fetches. */
		load,
		get ready() {
			return index !== null;
		},
		/** Front face, or null when the name matches no printing. */
		front(label: string | null | undefined): string | null {
			const entry = lookup(label);
			return entry ? `${CDN}/${entry.set}/${entry.number}.png` : null;
		},
		/** Deployed side of a leader, when it has one. */
		back(label: string | null | undefined): string | null {
			const entry = lookup(label);
			return entry?.back ? `${CDN}/${entry.set}/${entry.number}-b.png` : null;
		}
	};
}

export const cardArtState = createCardArtState();
