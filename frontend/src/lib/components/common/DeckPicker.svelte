<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import DeckName from './DeckName.svelte';
	import Popover from './Popover.svelte';
	import { deckId, deckOptions, type DeckOption } from '$lib/deck-options';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';
	import { percent } from '$lib/figures';

	/**
	 * Picks one deck of the scope, by face as much as by name.
	 *
	 * The list opens on the most played ones, because that is what most people came to
	 * pick, and narrows as one types.
	 */
	interface Props {
		label: string;
		/** The encoded scope the decks are read from. */
		q: string;
		value: { leader: string; base: string; aspect?: string } | null;
		onchange: (deck: DeckOption | null) => void;
		placeholder?: string;
		/** Whether the choice can be taken back; off where the page needs one. */
		clearable?: boolean;
		/** Decks not worth offering, by deckId: the ones already on the page. */
		exclude?: string[];
		class?: string;
	}

	let {
		label,
		q,
		value,
		onchange,
		placeholder,
		clearable = false,
		exclude = [],
		class: className
	}: Props = $props();

	const SHOWN = 30;

	let search = $state('');
	let decks = $state<DeckOption[]>([]);
	let loading = $state(false);

	async function load() {
		search = '';
		loading = true;
		decks = await deckOptions(q);
		loading = false;
	}

	const fold = (text: string) =>
		text
			.toLowerCase()
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '');

	const found = $derived.by(() => {
		const words = fold(search).split(/\s+/).filter(Boolean);
		const matching = decks.filter((deck) => {
			if (exclude.includes(deckId(deck))) return false;
			const text = fold(`${deck.leader} ${deck.base}`);
			return words.every((word) => text.includes(word));
		});
		return matching.slice(0, SHOWN);
	});
</script>

<div class={cn('flex min-w-0 items-center', className)}>
	<Popover title={label} class="w-88">
		{#snippet trigger({ open, toggle })}
			<button
				type="button"
				class="flex {value
					? 'h-11'
					: 'h-10 sm:h-9'} max-w-full min-w-60 items-center gap-2 rounded-md border border-border bg-card pr-3 pl-1.5 text-left transition-colors hover:border-muted-foreground/50"
				aria-expanded={open}
				aria-label="{label}: {value ? `${value.leader} · ${value.base}` : (placeholder ?? '')}"
				onclick={() => {
					if (!open) void load();
					toggle();
				}}
			>
				{#if value}
					<DeckName
						leader={value.leader}
						base={value.base}
						aspect={value.aspect}
						size="sm"
						subtitle={false}
						class="flex-1"
					/>
				{:else}
					<Search class="ml-1 size-4 shrink-0 opacity-60" aria-hidden="true" />
					<span class="flex-1 truncate text-sm text-muted-foreground">{placeholder ?? label}</span>
				{/if}
				<ChevronDown class="size-4 shrink-0 opacity-60" aria-hidden="true" />
			</button>
		{/snippet}
		{#snippet children({ close })}
			<label class="relative mb-1 block">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
					aria-hidden="true"
				/>
				<input
					type="text"
					class="h-10 w-full rounded-md border border-input bg-background pr-2 pl-8 text-base outline-none placeholder:text-muted-foreground focus:border-ring sm:h-9 sm:text-sm"
					placeholder={m.meta_find_placeholder()}
					aria-label={m.meta_find_placeholder()}
					bind:value={search}
					autocomplete="off"
					spellcheck="false"
					data-1p-ignore
					data-lpignore="true"
				/>
			</label>
			{#each found as deck (deckId(deck))}
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent"
					onclick={() => {
						close();
						onchange(deck);
					}}
				>
					<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} class="flex-1" />
					<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
						{percent(deck.relevance)}
					</span>
				</button>
			{:else}
				<p class="px-2 py-3 text-sm text-muted-foreground">
					{loading ? m.common_loading() : m.common_no_results()}
				</p>
			{/each}
		{/snippet}
	</Popover>
	{#if clearable && value}
		<button
			type="button"
			class="flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
			aria-label={m.common_remove()}
			onclick={() => onchange(null)}
		>
			<X class="size-4" aria-hidden="true" />
		</button>
	{/if}
</div>
