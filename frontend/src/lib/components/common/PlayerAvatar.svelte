<script lang="ts">
	import { cn } from '$lib/utils';

	/**
	 * A player's melee profile photo, with their initials as the fallback.
	 *
	 * Most players never upload one - the scraper only stores a URL for those who
	 * did - so the fallback is the common case, not the error case. Initials
	 * rather than a person icon: on a list of players a generic silhouette on
	 * every row is noise, while two letters still tell the rows apart.
	 *
	 * Decorative in both branches: the name is always written out beside it.
	 */
	interface Props {
		name: string;
		src?: string | null;
		class?: string;
	}

	let { name, src, class: className }: Props = $props();

	const initials = $derived(
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0])
			.join('')
			.toUpperCase()
	);
</script>

{#if src}
	<img
		{src}
		alt=""
		aria-hidden="true"
		loading="lazy"
		decoding="async"
		class={cn('size-8 shrink-0 rounded-full object-cover ring-1 ring-border', className)}
	/>
{:else}
	<span
		aria-hidden="true"
		class={cn(
			'flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground ring-1 ring-border',
			className
		)}
	>
		{initials}
	</span>
{/if}
