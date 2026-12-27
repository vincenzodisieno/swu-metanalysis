<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import { percent } from '$lib/figures';
	import { m } from '$lib/paraglide/messages';
	import type { Movement } from '$shared/meta';

	interface Props {
		deck: { movement: Movement; recentPercentage: number; metaPercentage: number };
	}

	let { deck }: Props = $props();

	const shares = $derived({
		recent: percent(deck.recentPercentage),
		share: percent(deck.metaPercentage)
	});
	const label = $derived(
		deck.movement === 'up' ? m.meta_going_up(shares) : m.meta_going_down(shares)
	);
</script>

<!-- The room is kept where there is no arrow, or the figures beside it would not line up. -->
<span class="inline-flex size-3.5 shrink-0 text-muted-foreground">
	{#if deck.movement !== 'steady'}
		{@const Arrow = deck.movement === 'up' ? ArrowUp : ArrowDown}
		<span role="img" aria-label={label} title={label}>
			<Arrow class="size-3.5" aria-hidden="true" />
		</span>
	{/if}
</span>
