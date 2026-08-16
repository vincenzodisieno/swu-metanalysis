declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** How deep into the app's own history this entry sits; see history.svelte.ts. */
			depth?: number;
		}
		// interface Platform {}
	}
}

export {};
