/**
 * A value a load may have handed over as a promise, read as if it had not.
 *
 * `{#await}` covers the markup, but not the parts of a page that derive from
 * the same value in the script - a sorted table, a filtered matchup list. This
 * settles it into state instead: the value where the load waited, the promise's
 * answer where it did not.
 *
 * The initial read is what makes it work while the server renders. Effects do
 * not run there, and on the server the load has always waited, so the value is
 * already the settled one and the first assignment is the whole story.
 *
 * `empty` is what the page shows until the answer arrives, and `pending` says
 * which of the two it is looking at - without that, "not here yet" and "there
 * is none" are the same empty table.
 */
export function createSettled<T>(read: () => T | Promise<T>, empty: T) {
	const first = read();
	const isPromise = first instanceof Promise;

	let value = $state<T>(isPromise ? empty : (first as T));
	let pending = $state(isPromise);

	$effect(() => {
		const answer = read();
		if (!(answer instanceof Promise)) {
			value = answer;
			pending = false;
			return;
		}

		let current = true;
		pending = true;
		void answer.then((settled) => {
			// A second navigation can land while the first answer is in flight; the
			// newer effect owns the state from then on.
			if (!current) return;
			value = settled;
			pending = false;
		});

		return () => {
			current = false;
		};
	});

	return {
		get current() {
			return value;
		},
		/** True while the answer is still on its way. */
		get pending() {
			return pending;
		}
	};
}
