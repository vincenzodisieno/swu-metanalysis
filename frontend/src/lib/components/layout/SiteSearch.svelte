<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { afterNavigate, goto } from '$app/navigation';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import { api } from '$lib/services/client';
	import { archetypePath } from '$lib/archetype';
	import type { CardType } from '$lib/cards.svelte';
	import { navGroups, type NavLink } from '$lib/nav-groups.svelte';
	import { resolve } from '$lib/paths';
	import { searchState } from '$lib/search.svelte';
	import { track } from '$lib/usage';
	import { debounce, formatCount, formatDate } from '$lib/utils';
	import { m } from '$lib/paraglide/messages';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['search.search.index']['types']['response']['data'];

	/** Any page, deck, card, player or event, from anywhere: Ctrl+K, or the bar at the top. */
	const MIN_LETTERS = 2;
	const EMPTY: Report = { decks: [], cards: [], players: [], tournaments: [] };

	let text = $state('');
	let report = $state<Report>(EMPTY);
	let asked = $state('');
	let pending = $state(false);
	let active = $state(0);
	let inputEl = $state<HTMLInputElement>();
	let listEl = $state<HTMLElement>();

	const pages = $derived.by((): NavLink[] => {
		const links = navGroups().flatMap((group) => group.links);
		const needle = text.trim().toLowerCase();
		if (!needle) return links.slice(0, 11);
		return links.filter((link) => link.label.toLowerCase().includes(needle)).slice(0, 4);
	});

	const deckHref = (deck: Report['decks'][number]) => archetypePath(deck.leader, deck.base);
	const cardHref = (id: number) => resolve('/(site)/(public)/cards/[id]', { id: String(id) });
	const playerHref = (id: number) => resolve('/(site)/(public)/players/[id]', { id: String(id) });
	const eventHref = (id: number) =>
		resolve('/(site)/(public)/tournaments/[id]', { id: String(id) });

	/** In the order they are drawn, which is the order the arrow keys walk. */
	const hrefs = $derived([
		...pages.map((page) => page.href),
		...report.decks.map(deckHref),
		...report.cards.map((card) => cardHref(card.id)),
		...report.players.map((player) => playerHref(player.id)),
		...report.tournaments.map((event) => eventHref(event.id))
	]);

	const nothing = $derived(
		hrefs.length === 0 && !pending && asked !== '' && text.trim().length >= MIN_LETTERS
	);

	async function ask(value: string) {
		const wanted = value.trim();
		if (wanted.length < MIN_LETTERS) {
			report = EMPTY;
			asked = '';
			pending = false;
			return;
		}
		pending = true;
		const [result, error] = await api
			.request('search.search.index', { query: { text: wanted } })
			.safe();
		// A slower answer to an earlier word must not replace the later one.
		if (wanted !== text.trim()) return;
		report = error ? EMPTY : result.data;
		asked = wanted;
		pending = false;
		noteEmpty(wanted);
	}
	/** Only once the typing has stopped: every half-written name finds nothing. */
	const noteEmpty = debounce((wanted: string) => {
		if (nothing && wanted === text.trim()) track('search_empty', { detail: wanted });
	}, 1_500);
	const askSoon = debounce(ask, 180);

	function onInput() {
		active = 0;
		askSoon(text);
	}

	$effect(() => {
		if (!searchState.visible) return;
		text = '';
		report = EMPTY;
		active = 0;
		inputEl?.focus();
	});

	afterNavigate(() => {
		if (searchState.visible) track('search');
		searchState.close();
	});

	function onWindowKey(event: KeyboardEvent) {
		if (event.key === 'k' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			if (searchState.visible) searchState.close();
			else searchState.open();
		}
		if (event.key === 'Escape') searchState.close();
	}

	function onInputKey(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			active = Math.min(Math.max(active + step, 0), hrefs.length - 1);
			listEl?.querySelectorAll('a')[active]?.scrollIntoView({ block: 'nearest' });
		}
		if (event.key === 'Enter' && hrefs[active]) {
			event.preventDefault();
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- every href here is already a resolve() call
			void goto(hrefs[active]);
		}
	}

	const offsets = $derived.by(() => {
		const decks = pages.length;
		const cards = decks + report.decks.length;
		const players = cards + report.cards.length;
		return { decks, cards, players, tournaments: players + report.players.length };
	});

	const rowClass = (index: number) =>
		`flex min-h-11 items-center gap-3 rounded-md px-2.5 py-1.5 ${index === active ? 'bg-accent' : 'hover:bg-accent/50'}`;
	const HEADING = 'px-2.5 pt-3 pb-1 text-xs text-muted-foreground';
</script>

<svelte:window onkeydown={onWindowKey} />

{#if searchState.visible}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-50 flex justify-center bg-background/70 sm:p-6 sm:pt-[10vh]"
		onclick={(event) => event.target === event.currentTarget && searchState.close()}
	>
		<div
			class="flex h-dvh w-full flex-col bg-popover text-popover-foreground sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-xl sm:border sm:border-border sm:shadow-2xl"
			role="dialog"
			aria-label={m.nav_search()}
		>
			<div class="flex items-center gap-2 border-b border-border px-3">
				<Search class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
				<input
					bind:this={inputEl}
					bind:value={text}
					oninput={onInput}
					onkeydown={onInputKey}
					type="text"
					class="h-13 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
					placeholder={m.search_placeholder()}
					aria-label={m.search_placeholder()}
					autocomplete="off"
					spellcheck="false"
					data-1p-ignore
					data-lpignore="true"
				/>
				<button
					type="button"
					class="flex size-11 items-center justify-center text-muted-foreground"
					aria-label={m.common_close()}
					onclick={() => searchState.close()}
				>
					<X class="size-5" aria-hidden="true" />
				</button>
			</div>

			<!-- eslint-disable svelte/no-navigation-without-resolve -- every href here is built by resolve() above -->
			<div bind:this={listEl} class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
				{#if pages.length > 0}
					<p class={HEADING}>{m.search_pages()}</p>
					{#each pages as link, index (link.href)}
						<a href={link.href} class={rowClass(index)}>
							<link.icon class="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
							{link.label}
						</a>
					{/each}
				{/if}

				{#if report.decks.length > 0}
					<p class={HEADING}>{m.search_decks()}</p>
					{#each report.decks as deck, index (`${deck.leader}||${deck.base}`)}
						<a href={deckHref(deck)} class={rowClass(offsets.decks + index)}>
							<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} class="flex-1" />
							<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
								{m.window_decks({ decks: formatCount(deck.entries) })}
							</span>
						</a>
					{/each}
				{/if}

				{#if report.cards.length > 0}
					<p class={HEADING}>{m.search_cards()}</p>
					{#each report.cards as card, index (card.id)}
						<a href={cardHref(card.id)} class={rowClass(offsets.cards + index)}>
							<CardImage
								name={card.subtitle ? `${card.name}, ${card.subtitle}` : card.name}
								type={card.type as CardType}
								shape="face"
								class="size-9 shrink-0"
								alt=""
							/>
							<span class="min-w-0 flex-1">
								<span class="block truncate">{card.name}</span>
								{#if card.subtitle}
									<span class="block truncate text-xs text-muted-foreground">{card.subtitle}</span>
								{/if}
							</span>
							<span class="shrink-0 text-xs text-muted-foreground">{card.set}</span>
						</a>
					{/each}
				{/if}

				{#if report.players.length > 0}
					<p class={HEADING}>{m.search_players()}</p>
					{#each report.players as player, index (player.id)}
						<a href={playerHref(player.id)} class={rowClass(offsets.players + index)}>
							<span class="min-w-0 flex-1 truncate">{player.name}</span>
							<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
								{m.search_events({ count: formatCount(player.entries) })}
							</span>
						</a>
					{/each}
				{/if}

				{#if report.tournaments.length > 0}
					<p class={HEADING}>{m.search_tournaments()}</p>
					{#each report.tournaments as event, index (event.id)}
						<a href={eventHref(event.id)} class={rowClass(offsets.tournaments + index)}>
							<CountryFlag country={event.country} />
							<span class="min-w-0 flex-1">
								<span class="block truncate">{event.type}, {event.location}</span>
								<span class="block text-xs text-muted-foreground tabular-nums">
									{formatDate(event.date)}
								</span>
							</span>
							<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
								{m.dashboard_players({ players: event.players })}
							</span>
						</a>
					{/each}
				{/if}

				{#if nothing}
					<p class="px-2.5 py-6 text-center text-sm text-muted-foreground">
						{m.search_nothing({ text: asked })}
					</p>
				{/if}
			</div>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	</div>
{/if}
