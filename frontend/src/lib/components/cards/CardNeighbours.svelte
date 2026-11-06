<script lang="ts">
	import { untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { goto } from '$app/navigation';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import type { Registry } from '$api-registry/schema';

	type Neighbours = Registry['cards.cards.neighbours']['types']['response']['data'];
	type Neighbour = NonNullable<Neighbours['next']>;

	/**
	 * `family` is the version being walked, so going through the prestige of a
	 * set stays on prestiges. `anchor` is the id the link lands on: the panel of
	 * counts, for the copy of this bar that sits next to it, so somebody filling
	 * a binder on a phone lands on the − and + again rather than on the picture.
	 * `keys` is for one copy of the bar only - two would each take the arrow.
	 *
	 * Every step replaces the history entry rather than adding one: walking a
	 * set is one visit, not two hundred pages. Pushed, the back link - which goes
	 * back whenever it can, see PageTitle - returned to the previous card instead
	 * of to the catalog the reader came from.
	 */
	let {
		cardId,
		family,
		anchor = null,
		keys = false
	}: { cardId: number; family: string; anchor?: string | null; keys?: boolean } = $props();

	let neighbours = $state<Neighbours | null>(null);
	let asked = '';

	$effect(() => {
		const id = cardId;
		const version = family;
		untrack(async () => {
			const key = `${id}|${version}`;
			asked = key;
			const [result, error] = await api
				.request('cards.cards.neighbours', {
					params: { id: String(id) },
					query: { version }
				})
				.safe();
			// Dropped if the reader has already moved on: the bar answers for the card on screen.
			if (asked === key) neighbours = error ? null : result.data;
		});
	});

	function href(card: Neighbour, withAnchor: boolean): string {
		const base = resolve('/(site)/(public)/cards/[id]', { id: String(card.id) });
		const query = family === 'Standard' ? '' : `?version=${encodeURIComponent(family)}`;
		return `${base}${query}${withAnchor && anchor ? `#${anchor}` : ''}`;
	}

	const label = (card: Neighbour) => `${card.set} ${card.number} · ${card.name}`;

	/*
	 * The arrows, for a reader at a keyboard going through a set card by card.
	 * Not while typing - the arrow moves the caret in a field - and not with a
	 * modifier held, which belongs to the browser. The scroll stays where it is:
	 * beside a laptop's picture the counts do not move from one card to the next.
	 */
	function onkeydown(event: KeyboardEvent) {
		if (!keys || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

		const to =
			event.key === 'ArrowLeft'
				? neighbours?.previous
				: event.key === 'ArrowRight'
					? neighbours?.next
					: null;
		if (!to) return;
		event.preventDefault();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- href() resolves the route and only appends the version and the anchor
		void goto(href(to, false), { noScroll: true, keepFocus: true, replaceState: true });
	}

	const link =
		'flex min-w-0 items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';
</script>

<svelte:window {onkeydown} />

<!-- Space held while the answer is out, so the page does not jump when it lands. -->
<nav
	aria-label={m.card_nav_label()}
	class="grid min-h-8 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2"
	title={keys ? m.card_nav_keys() : undefined}
>
	{#if neighbours?.previous}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- href() resolves the route and only appends the version and the anchor -->
		<a
			href={href(neighbours.previous, true)}
			data-sveltekit-replacestate
			class={link}
			aria-label={m.card_nav_previous({ card: label(neighbours.previous) })}
		>
			<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate">{label(neighbours.previous)}</span>
		</a>
	{:else}
		<span></span>
	{/if}

	{#if neighbours}
		<span class="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
			{m.card_nav_position({ position: neighbours.position, total: neighbours.total })}
		</span>
	{:else}
		<span></span>
	{/if}

	{#if neighbours?.next}
		<a
			href={href(neighbours.next, true)}
			data-sveltekit-replacestate
			class="{link} justify-end"
			aria-label={m.card_nav_next({ card: label(neighbours.next) })}
		>
			<span class="truncate">{label(neighbours.next)}</span>
			<ChevronRight class="size-4 shrink-0" aria-hidden="true" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<span></span>
	{/if}
</nav>
