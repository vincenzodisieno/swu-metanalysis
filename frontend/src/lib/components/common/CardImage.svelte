<script lang="ts">
	import ImageOff from '@lucide/svelte/icons/image-off';
	import { cardArtState } from '$lib/cards.svelte';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { cn } from '$lib/utils';

	interface Props {
		/** As a decklist or standings row spells it; normalisation is handled. */
		name: string;
		class?: string;
		alt?: string;
		/** Off for art that is already large enough to read. */
		preview?: boolean;
	}

	let { name, class: className, alt, preview = true }: Props = $props();

	// Depends on `ready` explicitly: the index usually arrives after the first
	// render, and without a tracked read here the derived never recomputes and
	// every card stays on the placeholder.
	const src = $derived(cardArtState.ready ? cardArtState.front(name) : null);

	function enter(event: MouseEvent) {
		if (preview) cardPreviewState.show(name, event.clientX, event.clientY);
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
	<!-- Aspect buckets like "Vigilance" are not printed cards, and a leader can
		 be missing from the catalog until the set import runs, so a miss is
		 expected rather than exceptional. -->
	<div
		class={cn('flex items-center justify-center rounded bg-muted text-muted-foreground', className)}
		title={name}
	>
		<ImageOff class="size-4" aria-hidden="true" />
		<span class="sr-only">{name}</span>
	</div>
{/if}
