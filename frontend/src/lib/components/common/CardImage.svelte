<script lang="ts">
	import ImageOff from '@lucide/svelte/icons/image-off';
	import { cardArtState } from '$lib/cards.svelte';
	import { cn } from '$lib/utils';

	interface Props {
		/** As a decklist or standings row spells it; normalisation is handled. */
		name: string;
		class?: string;
		alt?: string;
	}

	let { name, class: className, alt }: Props = $props();

	const src = $derived(cardArtState.front(name));
</script>

{#if src}
	<img
		{src}
		alt={alt ?? name}
		loading="lazy"
		decoding="async"
		class={cn('rounded object-contain', className)}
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
