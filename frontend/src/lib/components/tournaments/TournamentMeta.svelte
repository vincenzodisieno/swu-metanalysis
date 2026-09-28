<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['tournaments.tournaments.decks']['types']['response']['data'];
	type Deck = Report['decks'][number];

	interface Props {
		tournamentId: number;
	}

	let { tournamentId }: Props = $props();

	let report = $state<Report | null>(null);
	let loadError = $state(false);

	$effect(() => {
		const id = tournamentId;
		untrack(async () => {
			const [result, error] = await api
				.request('tournaments.tournaments.decks', { params: { id: String(id) } })
				.safe();
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;
		});
	});

	const decks = $derived(report?.decks ?? []);

	/**
	 * The decks this room had more of than the format does, and the ones it had
	 * fewer of.
	 *
	 * The floor is on the count rather than on the gap: one player bringing a
	 * deck nobody else plays is infinitely more of it than the field has, and
	 * that is a fact about one player. Two is the least that can be a choice
	 * several people made independently.
	 */
	const MIN_ENTRIES = 2;

	/** ...and on the other side, a deck the format actually plays. */
	const MIN_FIELD_SHARE = 1;

	const GAP_ROWS = 5;

	const over = $derived(
		decks
			.filter((deck) => deck.entries >= MIN_ENTRIES && (deck.delta ?? 0) > 0)
			.sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))
			.slice(0, GAP_ROWS)
	);

	const under = $derived(
		decks
			.filter((deck) => (deck.fieldShare ?? 0) >= MIN_FIELD_SHARE && (deck.delta ?? 0) < 0)
			.sort((a, b) => (a.delta ?? 0) - (b.delta ?? 0))
			.slice(0, GAP_ROWS)
	);

	const pct = (value: number | null) => (value === null ? '—' : `${value.toFixed(1)}%`);
	const signed = (value: number | null) =>
		value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1)}`;

	/** Held out of the markup so the anchor fits one line; see the meta page. */
	const CARD_CLASS =
		'flex flex-col gap-3 rounded-lg border border-border bg-card p-3 active:bg-accent/50';

	function deckHref(deck: Deck): string {
		return archetypePath(deck.leader, deck.base);
	}
</script>

{#snippet deckName(deck: Deck, imageClass: string)}
	<span class="flex min-w-0 items-center gap-2">
		<CardImage name={deck.leader} type="Leader" class="{imageClass} shrink-0 bg-muted" />
		<span class="flex min-w-0 flex-col">
			<span class="truncate text-sm font-medium" title={deck.leader}>{deck.leader}</span>
			<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
				<span class="truncate">{deck.base}</span>
			</span>
		</span>
	</span>
{/snippet}

{#snippet deckCell(deck: Deck)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string -->
	<a href={deckHref(deck)} class="flex min-w-0 items-center gap-2 hover:underline">
		{@render deckName(deck, 'h-11 w-16')}
	</a>
{/snippet}

{#snippet shareCell(deck: Deck)}
	<div class="flex flex-col">
		<span class="tabular-nums">{pct(deck.share)}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{m.tournament_meta_entries({ entries: deck.entries, total: report?.entries ?? 0 })}
		</span>
	</div>
{/snippet}

<!-- The share in the field beside the share here: the one reading this page has
	 that the standings do not - how much of this room a deck was, against how
	 much of the format it is. -->
{#snippet fieldCell(deck: Deck)}
	<div class="flex flex-col">
		<span class="tabular-nums">{pct(deck.fieldShare)}</span>
		<span
			class="text-xs tabular-nums {(deck.delta ?? 0) > 0
				? 'text-success'
				: (deck.delta ?? 0) < 0
					? 'text-destructive'
					: 'text-muted-foreground'}"
		>
			{signed(deck.delta)}
		</span>
	</div>
{/snippet}

{#snippet winCell(deck: Deck)}
	<div class="flex flex-col">
		<span class="tabular-nums">{pct(deck.winPercentage)}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{m.tournament_meta_record({ wins: deck.wins, matches: deck.matches })}
		</span>
	</div>
{/snippet}

{#snippet bestCell(deck: Deck)}
	<span class="tabular-nums">{deck.best === null ? '—' : `#${deck.best}`}</span>
{/snippet}

{#snippet gapRow(deck: Deck)}
	<li class="flex min-w-0 items-center gap-2 py-1.5 text-sm">
		<CardImage name={deck.leader} type="Leader" class="h-9 w-13 shrink-0 rounded bg-muted" />
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- see deckCell -->
			<a href={deckHref(deck)} class="min-w-0 truncate hover:underline" title={deck.leader}>
				{deck.leader}
			</a>
			<!-- The base too: two rows of the same leader are two archetypes, and
				 without it they read as the same deck listed twice. -->
			<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
				<span class="truncate tabular-nums">
					{deck.base} ·
					{m.tournament_meta_gap_detail({ here: pct(deck.share), field: pct(deck.fieldShare) })}
				</span>
			</span>
		</span>
		<span
			class="w-14 shrink-0 text-right text-sm font-semibold tabular-nums {(deck.delta ?? 0) > 0
				? 'text-success'
				: 'text-destructive'}"
		>
			{signed(deck.delta)}
		</span>
	</li>
{/snippet}

{#if loadError}
	<p class="text-sm text-destructive">{m.common_error_loading()}</p>
{:else if report === null}
	<div class="flex flex-col gap-2">
		{#each { length: 5 }, row (row)}
			<Skeleton class="h-11 w-full" rounded="md" />
		{/each}
	</div>
{:else if decks.length === 0}
	<p class="text-sm text-muted-foreground">{m.tournament_meta_empty()}</p>
{:else}
	<div class="flex flex-col gap-6">
		{#if over.length > 0 || under.length > 0}
			<!-- items-start: the two lists are rarely the same length. -->
			<div class="grid items-start gap-6 lg:grid-cols-2">
				{#if over.length > 0}
					<div class="flex min-w-0 flex-col gap-1">
						<h3 class="text-sm font-medium">{m.tournament_meta_over()}</h3>
						<p class="text-xs text-muted-foreground">
							{m.tournament_meta_gap_hint({
								set: report.field.set ?? '—',
								entries: report.fieldEntries
							})}
						</p>
						<ul class="flex flex-col divide-y divide-border/60">
							{#each over as deck (`${deck.leader}\n${deck.base}`)}
								{@render gapRow(deck)}
							{/each}
						</ul>
					</div>
				{/if}

				{#if under.length > 0}
					<div class="flex min-w-0 flex-col gap-1">
						<h3 class="text-sm font-medium">{m.tournament_meta_under()}</h3>
						<p class="text-xs text-muted-foreground">{m.tournament_meta_under_hint()}</p>
						<ul class="flex flex-col divide-y divide-border/60">
							{#each under as deck (`${deck.leader}\n${deck.base}`)}
								{@render gapRow(deck)}
							{/each}
						</ul>
					</div>
				{/if}
			</div>
		{/if}

		<div class="flex flex-col gap-2">
			<h3 class="text-sm font-medium">{m.tournament_meta_all()}</h3>
			<p class="text-xs text-muted-foreground">{m.tournament_meta_hint()}</p>

			<!-- One line per deck on a phone: five columns of figures under a heading
				 that has scrolled off the top say nothing. -->
			<div class="flex flex-col gap-2 sm:hidden">
				{#each decks as deck (`${deck.leader}\n${deck.base}`)}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- see deckCell -->
					<a href={deckHref(deck)} class={CARD_CLASS}>
						{@render deckName(deck, 'h-12 w-18')}
						<div class="grid grid-cols-3 gap-2 border-t border-border pt-2 text-sm">
							<Stat label={m.tournament_meta_share()} value={pct(deck.share)} />
							<Stat label={m.tournament_meta_field()} value={signed(deck.delta)} />
							<Stat label={m.tournament_meta_win()} value={pct(deck.winPercentage)} />
						</div>
					</a>
				{/each}
			</div>

			<div class="hidden sm:block">
				<Table
					columns={[
						{ key: 'deck', header: m.tournament_meta_deck(), cell: deckCell },
						{ key: 'share', header: m.tournament_meta_share(), cell: shareCell },
						{ key: 'field', header: m.tournament_meta_field(), cell: fieldCell },
						{ key: 'win', header: m.tournament_meta_win(), cell: winCell },
						{
							key: 'best',
							header: m.tournament_meta_best(),
							cell: bestCell,
							class: 'text-right'
						} satisfies Column<Deck>
					]}
					rows={decks}
					rowKey={(deck) => `${deck.leader}\n${deck.base}`}
					fit
				/>
			</div>
		</div>

		<a href={resolve('/meta')} class="text-sm text-primary hover:underline">
			{m.tournament_meta_field_link()}
		</a>
	</div>
{/if}
