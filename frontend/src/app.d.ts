import type { LeaderColours } from '$lib/leader-colours';

declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		interface PageData {
			/** Every leader's colours, for the bar under their face; see leader-colours.ts. */
			leaderColours?: LeaderColours;
		}
		interface PageState {
			/** How deep into the app's own history this entry sits; see history.svelte.ts. */
			depth?: number;
		}
		// interface Platform {}
	}
}

export {};
