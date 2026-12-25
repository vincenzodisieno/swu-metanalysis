<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Placement } from '@floating-ui/dom';
	import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
	import X from '@lucide/svelte/icons/x';
	import { portal } from '$lib/actions/portal';
	import { createCompact } from '$lib/viewport.svelte';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';

	/**
	 * A panel hanging off a control: beside it on a wide screen, a sheet from the
	 * bottom edge on a phone.
	 *
	 * Unlike Menu, what is inside is used rather than chosen from - a list to search,
	 * dates to pick, a note to read - so clicking in it does not close it.
	 */
	interface Props {
		trigger: Snippet<[{ open: boolean; toggle: () => void }]>;
		children: Snippet<[{ close: () => void }]>;
		/** Names the panel for a screen reader, and heads the sheet on a phone. */
		title: string;
		placement?: Placement;
		class?: string;
		onclose?: () => void;
	}

	let {
		trigger,
		children,
		title,
		placement = 'bottom-start',
		class: className,
		onclose
	}: Props = $props();

	const compact = createCompact();

	let open = $state(false);
	let triggerEl = $state<HTMLElement>();
	let panelEl = $state<HTMLElement>();

	function toggle() {
		if (open) close();
		else open = true;
	}

	function close() {
		if (!open) return;
		open = false;
		onclose?.();
	}

	$effect(() => {
		if (!open || compact.current || !triggerEl || !panelEl) return;
		const anchor = triggerEl;
		const panel = panelEl;

		return autoUpdate(anchor, panel, async () => {
			const { x, y } = await computePosition(anchor, panel, {
				strategy: 'fixed',
				placement,
				middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })]
			});
			panel.style.left = `${x}px`;
			panel.style.top = `${y}px`;
		});
	});

	function onWindowClick(event: MouseEvent) {
		if (!open) return;
		const target = event.target as Node;
		// Choosing an option can take it off the page before the click gets here, and
		// a detached node is inside no panel.
		if (!target.isConnected) return;
		if (triggerEl?.contains(target) || panelEl?.contains(target)) return;
		close();
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !open) return;
		close();
		triggerEl?.querySelector<HTMLElement>('button, a')?.focus();
	}
</script>

<svelte:window onclick={onWindowClick} onkeydown={onKeydown} />

<span bind:this={triggerEl} class="inline-flex shrink-0">
	{@render trigger({ open, toggle })}
</span>

{#if open}
	{#if compact.current}
		<div use:portal class="fixed inset-0 z-50 flex items-end bg-background/70">
			<div
				bind:this={panelEl}
				role="dialog"
				aria-label={title}
				class="flex max-h-[85dvh] w-full flex-col rounded-t-xl border-t border-border bg-popover text-popover-foreground shadow-2xl"
				style="padding-bottom: env(safe-area-inset-bottom)"
			>
				<div class="flex items-center justify-between gap-3 px-4 pt-3 pb-1">
					<span class="font-display text-lg font-semibold">{title}</span>
					<button
						type="button"
						class="-mr-2 flex size-11 items-center justify-center rounded-md text-muted-foreground"
						aria-label={m.common_close()}
						onclick={close}
					>
						<X class="size-5" aria-hidden="true" />
					</button>
				</div>
				<div class="min-h-0 overflow-y-auto overscroll-contain px-4 pb-5">
					{@render children({ close })}
				</div>
			</div>
		</div>
	{:else}
		<div
			use:portal
			bind:this={panelEl}
			role="dialog"
			aria-label={title}
			class={cn(
				'fixed top-0 left-0 z-50 max-h-[min(34rem,calc(100dvh-6rem))] w-72 overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-xl',
				className
			)}
		>
			{@render children({ close })}
		</div>
	{/if}
{/if}
