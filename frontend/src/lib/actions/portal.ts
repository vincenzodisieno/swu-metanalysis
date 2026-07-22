import type { Action } from 'svelte/action';

function resolveTarget(target?: HTMLElement | string): HTMLElement {
	if (target instanceof HTMLElement) return target;
	if (typeof target === 'string') {
		const el = document.querySelector<HTMLElement>(target);
		if (el) return el;
	}
	return document.body;
}

export const portal: Action<HTMLElement, HTMLElement | string | undefined> = (node, target) => {
	resolveTarget(target).appendChild(node);

	return {
		destroy() {
			node.remove();
		}
	};
};
