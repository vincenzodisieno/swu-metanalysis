import type { Action } from 'svelte/action';

function resolveTarget(target?: HTMLElement | string): HTMLElement {
	if (target instanceof HTMLElement) return target;
	if (typeof target === 'string') {
		const el = document.querySelector<HTMLElement>(target);
		if (el) return el;
	}
	return document.body;
}

/**
 * Moves the node to `target` (default document.body) once mounted. Used to
 * render floating UI (menus, popovers) outside of clipping/overflow-hidden
 * ancestors. Callers only ever portal nodes that are conditionally created
 * (e.g. `{#if open}`), so on destroy we just detach - re-inserting into the
 * original spot would race with Svelte's own block teardown trying to
 * remove the same node and leave it stuck visible.
 */
export const portal: Action<HTMLElement, HTMLElement | string | undefined> = (node, target) => {
	resolveTarget(target).appendChild(node);

	return {
		destroy() {
			node.remove();
		}
	};
};
