/**
 * Whether the primary pointer is touch/coarse rather than a mouse.
 *
 * A tap fires the same mouseenter/mousemove/mouseleave events a mouse does,
 * so anything gated only on those events (the card hover preview) pops open
 * on tap and then never receives the mouseleave that would close it again -
 * there is no hover on a touchscreen. Components read this instead of
 * wiring the hover preview unconditionally.
 */
function createPointerState() {
	const query = typeof window === 'undefined' ? null : window.matchMedia('(pointer: coarse)');
	let coarse = $state(query?.matches ?? false);

	query?.addEventListener('change', (event) => {
		coarse = event.matches;
	});

	return {
		get coarse() {
			return coarse;
		}
	};
}

export const pointerState = createPointerState();
