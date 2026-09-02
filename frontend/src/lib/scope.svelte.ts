import { api } from '$lib/services/client';
import { authState } from '$lib/auth.svelte';
import { encodeListQuery, type ListFilter } from '$shared/list_query';

/**
 * The tournament scope the reader last left a filter bar in, held per user
 * rather than per tab.
 *
 * A scope is a setting, not a navigation: someone reading the LAW meta is
 * reading it on every page, and having each one seed itself back to the newest
 * set made the app argue with the reader once per click. Only the tournament
 * fields travel - the backend drops the rest - so a name typed into a search
 * box stays where it was typed.
 *
 * Loaded once per session, like the facets: a page cannot seed its filter bar
 * before both have arrived, which is what `ready` is for.
 */
function createScopeState() {
	// Two states, because they mean different things: `null` is a user who has
	// never set a scope and gets the defaults, while an empty array is one who
	// deliberately cleared the bar and does not want them back.
	let stored = $state<ListFilter[] | null>(null);
	let loaded = $state(false);
	let inFlight: Promise<void> | null = null;
	let lastSaved: string | null = null;

	function load(): Promise<void> {
		if (inFlight) return inFlight;
		inFlight = api
			.request('profile.scope.show', {})
			.safe()
			.then(([result, error]) => {
				// A scope that cannot be read is not worth failing a page over: the
				// filter bar falls back to its defaults, which is where a user with no
				// stored scope starts anyway.
				stored = error ? null : ((result.data ?? null) as ListFilter[] | null);
				lastSaved = stored === null ? null : encodeListQuery({ filters: stored, sort: [] });
				loaded = true;
			});
		return inFlight;
	}

	return {
		load,
		/** False until the stored scope has arrived; nothing should seed before. */
		get ready() {
			return loaded;
		},
		/** Null where the user has never set one - the caller seeds its defaults. */
		get filters() {
			return stored;
		},

		/**
		 * Skips the write when nothing changed, because every page that mounts
		 * re-applies the scope it was just seeded with - and that is the same
		 * scope, not an edit worth a round trip.
		 */
		save(next: ListFilter[]) {
			const q = encodeListQuery({ filters: next, sort: [] });
			if (q === lastSaved) return;
			lastSaved = q;
			stored = next;

			/*
			 * A guest keeps their scope for the visit and writes none of it down.
			 *
			 * The account is shared, so a stored scope would be one visitor's
			 * filters shown to the next - and the write is refused anyway, which
			 * would raise "you need an account" at somebody who only moved a
			 * filter. The scope still works: it lives in this state either way.
			 */
			if (authState.user?.isGuest) return;

			void api.request('profile.scope.update', { body: { q } }).safe();
		}
	};
}

export const scopeState = createScopeState();
