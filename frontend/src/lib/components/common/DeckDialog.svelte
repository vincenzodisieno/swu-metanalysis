<script lang="ts" module>
	export type DeckCard = { name: string; quantity: number };
	export type DeckView = {
		leader: string;
		base: string;
		mainDeck: DeckCard[];
		sideboard: DeckCard[];
	};
</script>

<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import Button from './Button.svelte';
	import CardImage from './CardImage.svelte';

	interface Props {
		open: boolean;
		deck: DeckView | null;
		playerName?: string | null;
	}

	let { open = $bindable(), deck, playerName }: Props = $props();

	let dialogEl = $state<HTMLDialogElement | undefined>();

	$effect(() => {
		if (!dialogEl) return;
		if (open && !dialogEl.open) dialogEl.showModal();
		if (!open && dialogEl.open) dialogEl.close();
	});

	function close() {
		open = false;
	}

	const total = $derived((deck?.mainDeck ?? []).reduce((sum, card) => sum + card.quantity, 0));
</script>

{#snippet cardGrid(cards: DeckCard[])}
	<ul class="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
		{#each cards as card (card.name)}
			<li class="flex flex-col gap-1">
				<div class="relative">
					<CardImage name={card.name} class="aspect-[5/7] w-full bg-muted" />
					{#if card.quantity > 1}
						<span
							class="absolute right-1 bottom-1 rounded bg-background/90 px-1.5 py-0.5 text-xs font-semibold tabular-nums"
						>
							{card.quantity}
						</span>
					{/if}
				</div>
				<span class="line-clamp-2 text-[0.7rem] leading-tight text-muted-foreground">
					{card.name}
				</span>
			</li>
		{/each}
	</ul>
{/snippet}

<dialog
	bind:this={dialogEl}
	onclose={close}
	oncancel={close}
	class="max-h-[85vh] w-full max-w-3xl rounded-lg border border-border bg-card p-0 text-card-foreground backdrop:bg-black/50"
>
	{#if deck}
		<div class="flex max-h-[85vh] flex-col">
			<div class="flex items-start justify-between gap-4 border-b border-border p-4">
				<div class="flex items-center gap-3">
					<!-- The leader is landscape, so it gets its own wider slot. -->
					<CardImage name={deck.leader} class="h-14 w-20 shrink-0 bg-muted" />
					<div class="flex flex-col">
						{#if playerName}
							<span class="text-xs text-muted-foreground">{playerName}</span>
						{/if}
						<span class="font-semibold">{deck.leader}</span>
						<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
							<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.base)}"></span>
							{deck.base}
						</span>
					</div>
				</div>
				<Button variant="ghost" size="icon" aria-label={m.common_dismiss()} onclick={close}>
					<X class="size-5" aria-hidden="true" />
				</Button>
			</div>

			<div class="flex-1 overflow-y-auto p-4">
				{#if deck.mainDeck.length > 0}
					<h3 class="pb-2 text-sm font-medium">
						{m.deck_main()}
						<span class="text-muted-foreground tabular-nums">({total})</span>
					</h3>
					{@render cardGrid(deck.mainDeck)}
				{:else}
					<p class="text-sm text-muted-foreground">{m.deck_not_published()}</p>
				{/if}

				{#if deck.sideboard.length > 0}
					<h3 class="pt-5 pb-2 text-sm font-medium">{m.deck_sideboard()}</h3>
					{@render cardGrid(deck.sideboard)}
				{/if}
			</div>
		</div>
	{/if}
</dialog>
