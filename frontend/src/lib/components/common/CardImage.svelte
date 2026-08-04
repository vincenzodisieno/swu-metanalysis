<script lang="ts">
	import ImageOff from '@lucide/svelte/icons/image-off';
	import { cardArtState, type CardType } from '$lib/cards.svelte';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { cn } from '$lib/utils';

	interface Props {
		/** As a decklist or standings row spells it; normalisation is handled. */
		name: string;
		/**
		 * Which printing is wanted. Names collide across types - a leader and a
		 * unit share one, and the aspect buckets in the base column collide with
		 * unrelated events - so anything that knows the type should say so.
		 */
		type?: CardType;
		class?: string;
		alt?: string;
		/** Off for art that is already large enough to read. */
		preview?: boolean;
		/**
		 * Classes for the no-art tile. A base archetype like "Vigilance" names an
		 * aspect bucket, not a card, so its art will never resolve - the caller
		 * passes the aspect surface and the gap reads as the aspect.
		 */
		tint?: string;
		/** Shown on the no-art tile instead of the generic icon. */
		label?: string;
	}

	let { name, type, class: className, alt, preview = true, tint, label }: Props = $props();

	// Depends on `ready` explicitly: the index usually arrives after the first
	// render, and without a tracked read here the derived never recomputes and
	// every card stays on the placeholder.
	const src = $derived(cardArtState.ready ? cardArtState.front(name, type) : null);

	function enter(event: MouseEvent) {
		if (preview) cardPreviewState.show(name, event.clientX, event.clientY, type);
	}

	function move(event: MouseEvent) {
		if (preview) cardPreviewState.move(event.clientX, event.clientY);
	}

	function leave() {
		if (preview) cardPreviewState.hide();
	}
</script>

{#if src}
	<!-- The hover preview is an affordance on top of the art; the card name is
		 always present as text beside it, so nothing depends on the pointer. -->
	<img
		{src}
		alt={alt ?? name}
		loading="lazy"
		decoding="async"
		class={cn('rounded object-contain', preview && 'cursor-zoom-in', className)}
		onmouseenter={enter}
		onmousemove={move}
		onmouseleave={leave}
	/>
{:else}
	<!-- Aspect buckets like "Vigilance" are not printed bases, and a card can be
		 missing from the catalog until the set import runs, so a miss is expected
		 rather than exceptional. -->
	<div
		class={cn(
			'flex items-center justify-center rounded px-1 text-center',
			tint ?? 'bg-muted text-muted-foreground',
			className
		)}
		title={name}
	>
		{#if label}
			<span class="truncate text-xs font-medium">{label}</span>
		{:else}
			<ImageOff class="size-4" aria-hidden="true" />
			<span class="sr-only">{name}</span>
		{/if}
	</div>
{/if}
