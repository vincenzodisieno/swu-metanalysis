<script lang="ts">
	import FlipHorizontal from '@lucide/svelte/icons/flip-horizontal';
	import X from '@lucide/svelte/icons/x';
	import Hexagon from '@lucide/svelte/icons/hexagon';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import { artByName, artByUrl, type ArtShape } from '$lib/art';
	import type { CardType } from '$lib/cards.svelte';
	import { cardPreviewState, printedCard, type PrintedCard } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import { portal } from '$lib/actions/portal';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';
	import { isAspectArchetype } from '$shared/star_wars';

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
		/** Which part of the card is drawn; see $lib/art. */
		shape?: ArtShape;
		/** Off for art that is already large enough to read. */
		preview?: boolean;
		/**
		 * Classes for the no-art tile. A base archetype like "Vigilance" names an
		 * aspect bucket, not a card, so its art will never resolve - the caller
		 * passes the aspect surface and the gap reads as the aspect.
		 */
		tint?: string;
		/**
		 * What the no-art tile spells out, when the card's own name is not the
		 * right answer - a base archetype tile says "Vigilance", not the name of
		 * the printing the row happened to resolve to. Defaults to `name`: a
		 * missing printing should still tell you which card is missing.
		 */
		label?: string;
		/**
		 * The art of the printing this row resolved to, where the caller knows it.
		 *
		 * The name index cannot answer for a list registered in another language:
		 * it is keyed by the catalog's English spelling, and "Barrage Dévastateur"
		 * is not in it, so a French decklist drew sixty empty tiles even though
		 * every one of those cards had resolved and its art was already in the
		 * response. Given this, the index is not consulted at all.
		 */
		art?: { front: string; back: string | null } | null;
	}

	let {
		name,
		type,
		shape = 'card',
		class: className,
		alt,
		preview = true,
		tint,
		label,
		art
	}: Props = $props();

	const src = $derived(
		art?.front ? artByUrl(art.front, shape, type) : artByName(name, shape, type)
	);

	const isAspect = $derived(type === 'Base' && isAspectArchetype(name));

	// The address is written without knowing whether the card exists, so a missing
	// one is only found out by asking for it.
	let missing = $state<string | null>(null);

	/**
	 * A picture that failed before this component was listening has already fired its
	 * `error`: the document arrives with the image in it, and hydration comes later.
	 */
	function noticeMissing(node: HTMLImageElement) {
		if (node.complete && node.naturalWidth === 0) missing = src;
	}

	// The hover preview only makes sense with a mouse: a tap fires
	// mouseenter/mousemove but never a mouseleave, since there is no hover to
	// leave, so on a touch device it would pop open and stay stuck.
	function enter(event: MouseEvent) {
		if (!preview || pointerState.coarse) return;
		cardPreviewState.show({ name, type, art }, event.clientX, event.clientY);
	}

	function move(event: MouseEvent) {
		if (preview && !pointerState.coarse) cardPreviewState.move(event.clientX, event.clientY);
	}

	function leave() {
		if (preview && !pointerState.coarse) cardPreviewState.hide();
	}

	// Thumbnails like this one are frequently the first thing inside a link to
	// a deck or card page. On touch there is no hover to read the art from, so
	// tapping the thumbnail itself opens a zoom instead of following the link -
	// tapping anywhere else in the row still navigates, so nothing is lost.
	let zoomed = $state<PrintedCard | null>(null);
	let showBack = $state(false);

	async function click(event: MouseEvent) {
		if (!preview || !pointerState.coarse) return;
		event.preventDefault();
		event.stopPropagation();
		showBack = false;
		zoomed = await printedCard({ name, type, art });
	}
</script>

{#if src && missing !== src}
	<img
		{src}
		alt={alt ?? name}
		loading="lazy"
		decoding="async"
		use:noticeMissing
		onerror={() => (missing = src)}
		class={cn(
			'rounded',
			shape === 'card' ? 'object-contain' : 'object-cover',
			preview && 'cursor-zoom-in',
			className
		)}
		onmouseenter={enter}
		onmousemove={move}
		onmouseleave={leave}
		onclick={click}
	/>
	{#if zoomed}
		<!-- Portalled to <body>: the thumbnail is usually inside a link to the
			 deck/card page, and a button nested inside that link is invalid HTML -
			 some browsers still fire the link's navigation on click even though the
			 button's own handler calls stopPropagation. Moving the overlay out of
			 the link's subtree sidesteps that instead of fighting it. -->
		<div
			use:portal
			class="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur"
			role="presentation"
			onclick={() => (zoomed = null)}
		>
			<div
				role="presentation"
				onclick={(event) => event.stopPropagation()}
				class="flex w-full max-w-xs flex-col items-center gap-2"
			>
				<img
					src={showBack && zoomed.back ? zoomed.back : zoomed.front}
					alt={alt ?? name}
					class="w-full rounded-lg shadow-2xl"
				/>
				<div class="flex items-center gap-2">
					{#if zoomed.back}
						<button
							type="button"
							class="inline-flex items-center gap-1.5 rounded-full bg-background/95 px-3 py-1.5 text-xs font-medium text-foreground shadow"
							onclick={() => (showBack = !showBack)}
						>
							<FlipHorizontal class="size-3.5" aria-hidden="true" />
							{showBack ? m.catalog_show_front() : m.catalog_show_back()}
						</button>
					{/if}
					<button
						type="button"
						class="inline-flex items-center justify-center rounded-full bg-background/95 p-1.5 shadow"
						aria-label={m.catalog_close()}
						onclick={() => (zoomed = null)}
					>
						<X class="size-3.5" aria-hidden="true" />
					</button>
				</div>
			</div>
		</div>
	{/if}
{:else}
	<!-- Aspect buckets like "Vigilance" are not printed bases, and a card can be
		 missing from the catalog until the set import runs, so a miss is expected
		 rather than exceptional. -->
	{@const missingLabel = label ?? name}
	<div
		class={cn(
			'flex items-center justify-center rounded px-1 text-center',
			tint ?? 'bg-muted text-muted-foreground',
			className
		)}
		title={name}
	>
		{#if missingLabel && shape === 'card'}
			<!-- The name rather than a generic icon: on a page of thumbnails, "no
				 art" is only useful if it also says which card it is. Clamped to two
				 lines because these tiles are as small as 3rem wide. -->
			<span class="line-clamp-2 text-[0.65rem] leading-tight font-medium">{missingLabel}</span>
		{:else if isAspect}
			<Hexagon class="size-4" fill="currentColor" aria-hidden="true" />
		{:else}
			<ImageOff class="size-4" aria-hidden="true" />
		{/if}
	</div>
{/if}
