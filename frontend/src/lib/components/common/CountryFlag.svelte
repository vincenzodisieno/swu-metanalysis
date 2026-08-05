<script lang="ts">
	import { flagUrl } from '$lib/countries';
	import { cn } from '$lib/utils';

	/**
	 * The flag of a country, next to the name it belongs to.
	 *
	 * Decorative by design: the country is always written out beside it, so the
	 * image is hidden from assistive tech rather than repeating the same word.
	 * A country the index cannot resolve renders nothing at all - a placeholder
	 * box would read as "some other country".
	 */
	interface Props {
		/** A country name, a two-letter code, or a full venue line. */
		country: string | null | undefined;
		class?: string;
	}

	let { country, class: className }: Props = $props();

	const src = $derived(flagUrl(country));
</script>

{#if src}
	<img
		{src}
		alt=""
		aria-hidden="true"
		loading="lazy"
		decoding="async"
		class={cn('h-3.5 w-5 shrink-0 rounded-xs object-cover ring-1 ring-border/60', className)}
	/>
{/if}
