/**
 * Whether the search over the whole site is open.
 *
 * Held here rather than in the dialog because it is opened from three places that do
 * not know each other: the side column, the bar on a phone, and Ctrl+K.
 */
function createSearchState() {
	let visible = $state(false);

	return {
		get visible() {
			return visible;
		},
		open() {
			visible = true;
		},
		close() {
			visible = false;
		}
	};
}

export const searchState = createSearchState();
