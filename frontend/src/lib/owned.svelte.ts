import { missionsState } from '$lib/missions.svelte';
import { api } from '$lib/services/client';
import { printingFamily } from '$shared/star_wars';

/**
 * How many copies of everything the reader owns, fetched once and kept.
 *
 * The catalog draws hundreds of tiles and each one wants to say whether it is
 * owned, so this is loaded like the card art index: one request for the whole
 * answer, shared by every component that asks. A collection is one person's
 * cards, so the whole answer is small.
 *
 * Written through rather than refetched: adding a copy from a tile has to
 * change the badge on that tile immediately, and a round trip to find out what
 * we just did is a round trip to draw a number we already know.
 */
function createOwnedState() {
	let byCard = $state<Record<number, number>>({});
	let byVariant = $state<Record<number, number>>({});
	let byFamily = $state<Record<string, number>>({});
	let byPrinting = $state<Record<string, number>>({});
	let loaded = $state(false);
	let inFlight: Promise<void> | null = null;

	async function load(): Promise<void> {
		if (loaded || inFlight) return inFlight ?? undefined;

		inFlight = api
			.request('collection.collection.owned', {})
			.safe()
			.then(([result, error]) => {
				if (!error) {
					byCard = result.data.byCard;
					byVariant = result.data.byVariant;
					byFamily = result.data.byFamily;
					byPrinting = result.data.byPrinting;
					if (Object.keys(byCard).length > 0) missionsState.usedBefore('collection');
				}
				loaded = true;
				inFlight = null;
			});

		return inFlight;
	}

	return {
		load,
		get ready() {
			return loaded;
		},
		ofCard: (cardId: number) => byCard[cardId] ?? 0,
		ofVariant: (variantId: number) => byVariant[variantId] ?? 0,
		/** One printing in one language, or in none, which is the count a +1 moves. */
		ofPrinting: (variantId: number, locale: string | null) =>
			byPrinting[`${variantId}:${locale ?? ''}`] ?? 0,
		/**
		 * What one catalog tile stands for: a version, not a row.
		 *
		 * The grid collapses the foil and hyperspace printings into the Standard
		 * tile, so counting the row behind it told somebody holding two Standard
		 * Foils that they had none.
		 */
		ofFamily: (cardId: number, variantType: string | null | undefined) =>
			byFamily[`${cardId}:${printingFamily(variantType ?? 'Standard')}`] ?? 0,
		/**
		 * After a change the API accepted, so the tiles do not wait for a reload.
		 *
		 * `quantity` is the new count in `locale` alone, which is what the API was
		 * told; the totals move by the difference.
		 */
		set(
			cardId: number,
			variantId: number,
			variantType: string,
			locale: string | null,
			quantity: number
		) {
			const printing = `${variantId}:${locale ?? ''}`;
			const delta = quantity - (byPrinting[printing] ?? 0);
			const key = `${cardId}:${printingFamily(variantType)}`;

			byPrinting = { ...byPrinting, [printing]: quantity };
			byVariant = { ...byVariant, [variantId]: Math.max(0, (byVariant[variantId] ?? 0) + delta) };
			byCard = { ...byCard, [cardId]: Math.max(0, (byCard[cardId] ?? 0) + delta) };
			byFamily = { ...byFamily, [key]: Math.max(0, (byFamily[key] ?? 0) + delta) };
			missionsState.used('collection');
		}
	};
}

export const ownedState = createOwnedState();

/**
 * What a count looks like at a glance.
 *
 * The semantic scale, not the aspect hues: red, green, blue and yellow mean the
 * four SWU aspects everywhere else on this site, and a coloured mark on a card
 * in the catalog would be read as one. Magnitude gets destructive-to-success,
 * which is the same encoding a win rate gets - and the number stays written
 * inside, so one copy still reads apart from two.
 *
 * Four is a playset and gets the filled treatment rather than a fifth colour:
 * it is the only count that means "done".
 */
export function ownedClass(count: number): string {
	if (count === 0) return 'border-destructive/40 bg-destructive/10 text-destructive';
	if (count >= 4) return 'border-success bg-success text-success-foreground';
	if (count >= 3) return 'border-success/40 bg-success/10 text-success';
	return 'border-warning/40 bg-warning/10 text-warning';
}
