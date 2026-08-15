<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { m } from '$lib/paraglide/messages';

	/*
	 * The overlay closes when the pointer leaves the thumbnail - but a thumbnail
	 * that is navigated away from never fires that, so clicking a card while its
	 * preview was open left the picture floating over the next page with nothing
	 * left on screen to dismiss it. The layer outlives every page, so it is the
	 * only thing that can clear itself.
	 */
	afterNavigate(() => cardPreviewState.hide());

	/** Card proportions, so the overlay never has to guess and jump. */
	const WIDTH = 300;
	const HEIGHT = 420;
	const GAP = 20;

	const preview = $derived(cardPreviewState.current);
	const showingBack = $derived(cardPreviewState.showingBack);

	/*
	 * Placed next to the cursor and clamped inside the viewport: near the right
	 * edge it flips to the left of the pointer instead of hanging off-screen,
	 * and it never covers the pointer itself.
	 */
	const position = $derived.by(() => {
		if (!preview) return { left: 0, top: 0 };
		const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
		const vh = typeof window === 'undefined' ? 800 : window.innerHeight;

		const flip = preview.x + GAP + WIDTH > vw;
		const left = flip ? Math.max(GAP, preview.x - GAP - WIDTH) : preview.x + GAP;
		const top = Math.min(Math.max(GAP, preview.y - HEIGHT / 2), Math.max(GAP, vh - HEIGHT - GAP));
		return { left, top };
	});

	function onKey(event: KeyboardEvent) {
		if (event.key === 'Control') cardPreviewState.setCtrl(event.type === 'keydown');
	}
</script>

<svelte:window
	on:keydown={onKey}
	on:keyup={onKey}
	on:blur={() => cardPreviewState.setCtrl(false)}
/>

{#if preview}
	<div
		class="pointer-events-none fixed z-50 flex flex-col gap-1"
		style="left: {position.left}px; top: {position.top}px; width: {WIDTH}px"
		aria-hidden="true"
	>
		<img
			src={showingBack && preview.back ? preview.back : preview.front}
			alt=""
			class="w-full rounded-lg border border-border shadow-2xl"
		/>
		{#if preview.back}
			<span
				class="self-start rounded bg-background/95 px-2 py-1 text-xs text-muted-foreground shadow"
			>
				{showingBack ? m.card_preview_front_hint() : m.card_preview_back_hint()}
			</span>
		{/if}
	</div>
{/if}
