<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { CardType } from '$lib/cards.svelte';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import { cn } from '$lib/utils';

	/**
	 * A card's name that shows the card when the pointer rests on it.
	 *
	 * The thumbnails beside most names already do, but a thumbnail is a target
	 * the size of a fingernail and the name next to it is where the eye is:
	 * reading down a decklist, nobody aims for the picture. Mouse only, for the
	 * reason CardImage gives - a tap never sends the mouseleave that would close
	 * it - so on a phone the name stays plain text inside whatever link holds it.
	 */
	interface Props {
		name: string;
		type?: CardType;
		/** The printing's own art, where the caller has it; see CardImage. */
		art?: { front: string; back: string | null } | null;
		class?: string;
		/** What is written, when it is not the name itself. */
		children?: Snippet;
	}

	let { name, type, art, class: className, children }: Props = $props();

	function enter(event: MouseEvent) {
		if (pointerState.coarse) return;
		if (art?.front) {
			cardPreviewState.showArt(
				{ front: art.front, back: art.back, name },
				event.clientX,
				event.clientY
			);
			return;
		}
		cardPreviewState.show(name, event.clientX, event.clientY, type);
	}
</script>

<!-- The hover only adds a picture to text that already says everything; there
	 is no action to reach by keyboard, so the element stays plain text. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
	class={cn('min-w-0 truncate', className)}
	title={name}
	onmouseenter={enter}
	onmousemove={(event) =>
		!pointerState.coarse && cardPreviewState.move(event.clientX, event.clientY)}
	onmouseleave={() => !pointerState.coarse && cardPreviewState.hide()}
>
	{#if children}{@render children()}{:else}{name}{/if}
</span>
