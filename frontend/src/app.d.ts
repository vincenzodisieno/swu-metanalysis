import type { LeaderColours } from '$lib/leader-colours';
import type { PriceChoice } from '$shared/price_choice';
import type { Currency } from '$shared/prices';

declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		interface PageData {
			/** Every leader's colours, for the bar under their face; see leader-colours.ts. */
			leaderColours?: LeaderColours;
			/** Which market and currency prices are drawn in; see prices.svelte.ts. */
			priceChoice?: PriceChoice;
			/** How much of each currency one euro buys today; null when nobody could say. */
			rates?: Record<Currency, number> | null;
		}
		interface PageState {
			/** How deep into the app's own history this entry sits; see history.svelte.ts. */
			depth?: number;
		}
		// interface Platform {}
	}
}

export {};
