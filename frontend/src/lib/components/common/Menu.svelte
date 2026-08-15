<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Placement } from '@floating-ui/dom';
</script>

<script lang="ts">
	import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';
	import { portal } from '$lib/actions/portal';
	import { cn } from '$lib/utils';

	interface Props {
		trigger: Snippet<[{ open: boolean; toggle: () => void }]>;
		children: Snippet<[{ close: () => void }]>;
		placement?: Placement;
		offsetPx?: number;
		class?: string;
		/**
		 * The trigger sits in a wrapper of its own, which floating-ui measures, so
		 * a trigger that has to fill its column - a form control rather than an
		 * icon button - has to widen that wrapper too.
		 */
		triggerClass?: string;
	}

	let {
		trigger,
		children,
		placement = 'bottom-end',
		offsetPx = 4,
		class: className,
		triggerClass
	}: Props = $props();

	let open = $state(false);
	let triggerEl = $state<HTMLElement>();
	let panelEl = $state<HTMLElement>();

	function toggle() {
		open = !open;
	}

	function close() {
		open = false;
	}

	$effect(() => {
		if (!open || !triggerEl || !panelEl) return;

		return autoUpdate(triggerEl, panelEl, async () => {
			if (!triggerEl || !panelEl) return;
			const { x, y } = await computePosition(triggerEl, panelEl, {
				strategy: 'fixed',
				placement,
				middleware: [offset(offsetPx), flip(), shift({ padding: 8 })]
			});
			panelEl.style.left = `${x}px`;
			panelEl.style.top = `${y}px`;
		});
	});

	function handleOutsideClick(event: MouseEvent) {
		if (!open) return;
		const target = event.target as Node;
		if (triggerEl?.contains(target) || panelEl?.contains(target)) return;
		close();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && open) {
			close();
			triggerEl?.focus();
		}
	}
</script>

<svelte:window onclick={handleOutsideClick} onkeydown={handleKeydown} />

<div bind:this={triggerEl} class={cn('inline-block', triggerClass)}>
	{@render trigger({ open, toggle })}
</div>

{#if open}
	<div
		use:portal
		bind:this={panelEl}
		data-menu-panel
		class={cn(
			'fixed z-50 min-w-40 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg',
			// A panel taller than the screen has nowhere to be flipped or shifted
			// to, so floating-ui leaves its last items - the log-out, usually -
			// past the bottom edge with no way to reach them. Capped at the
			// viewport it scrolls instead; `overscroll-contain` stops that scroll
			// from carrying on into the page behind it once it hits the end.
			'max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain',
			className
		)}
	>
		{@render children({ close })}
	</div>
{/if}
