<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	type Report = Registry['meta.meta.deck_cards']['types']['response']['data'];
	type CardRow = Report['cards'][number];
	type Copy = CardRow['copies'][number];

	/**
	 * Below the threshold a split is shown but never coloured. One deck that
	 * happened to win its tournament produces a 100% card, which is exactly the
	 * conclusion this page must not invite.
	 *
	 * The threshold scales with the archetype's own sample rather than being a
	 * flat number: ten decks is most of the evidence there is for a fringe deck
	 * and a rounding error for a tier-one one. sqrt, because that is how the
	 * error on a win rate shrinks - it tracks the point where a split stops
	 * being noise instead of a share, which would keep raising the bar on a
	 * popular archetype until real tech cards fell under it.
	 */
	const ABSOLUTE_FLOOR = 3;

	/** Same band as the meta table: two points either side counts as level. */
	const EDGE = 2;

	const leader = $derived(page.url.searchParams.get('leader') ?? '');
	const base = $derived(page.url.searchParams.get('base') ?? '');

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters());

	$effect(() => {
		cardArtState.load();
		if (!leader || !base) {
			loading = false;
			loadError = true;
			return;
		}
		if (!ready) return;

		loading = true;
		api
			.request('meta.meta.deck_cards', { query: { leader, base, q: query.param } })
			.safe()
			.then(([result, error]) => {
				loading = false;
				if (error) {
					loadError = true;
					return;
				}
				report = result.data;
			});
	});

	const minDecksForColour = $derived(
		Math.max(ABSOLUTE_FLOOR, Math.round(Math.sqrt(report?.baseline.decks ?? 0)))
	);

	/** Only render columns the data actually uses - SWU allows three copies. */
	const quantities = $derived.by(() => {
		const seen: number[] = [];
		for (const card of report?.cards ?? []) {
			for (const copy of card.copies) {
				if (!seen.includes(copy.quantity)) seen.push(copy.quantity);
			}
		}
		return seen.sort((a, b) => a - b);
	});

	/** "1 deck" reads as a warning; "1 decks" reads as a typo. */
	function decksLabel(decks: number): string {
		return decks === 1 ? m.cards_decks_one({ decks }) : m.cards_decks_other({ decks });
	}

	function matchesLabel(matches: number): string {
		return matches === 1 ? m.cards_matches_one({ matches }) : m.cards_matches_other({ matches });
	}

	function find(card: CardRow, zone: 'main' | 'side', quantity: number): Copy | undefined {
		return card.copies.find((c) => c.zone === zone && c.quantity === quantity);
	}

	function cellClass(copy: Copy): string {
		if (copy.decks < minDecksForColour) return 'text-muted-foreground';
		const baseline = report?.baseline.winPercentage ?? 50;
		if (copy.winPercentage >= baseline + EDGE) return 'text-success font-medium';
		if (copy.winPercentage <= baseline - EDGE) return 'text-destructive font-medium';
		return 'text-foreground';
	}
</script>

{#snippet cell(card: CardRow, zone: 'main' | 'side', quantity: number)}
	{@const copy = find(card, zone, quantity)}
	<td class="border-l border-border/50 px-2 py-2 text-right">
		{#if copy}
			<div
				class="flex flex-col items-end leading-tight"
				title={m.cards_cell_detail({
					winPercentage: copy.winPercentage.toFixed(1),
					matches: copy.matches,
					decks: copy.decks
				})}
			>
				<span class="tabular-nums {cellClass(copy)}">{copy.winPercentage.toFixed(1)}%</span>
				<span class="text-[0.65rem] text-muted-foreground tabular-nums">
					{decksLabel(copy.decks)}
				</span>
			</div>
		{:else}
			<span class="text-muted-foreground">&mdash;</span>
		{/if}
	</td>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex flex-col gap-1">
		<a
			href={resolve('/meta')}
			class="inline-flex w-fit items-center gap-1 text-sm text-primary hover:underline"
		>
			<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
			{m.cards_back()}
		</a>
		<PageTitle title={m.cards_title()} />
	</div>

	<!-- The same bar as the meta table this page is reached from, cut included:
		 the reason to open one archetype's card list is usually to ask what the
		 decks that finished well were running, and without the cut the answer is
		 averaged with every list that went 1-4. -->
	<FilterBar {filters} {query} />

	<Card>
		{#if loadError}
			<p class="text-sm text-destructive">{m.common_error_loading()}</p>
		{:else if loading}
			<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
		{:else if report}
			<div class="flex flex-wrap items-center justify-between gap-4">
				<!-- min-w-0 on the group, not just on the text column inside it: as a flex
					 item this div defaults to min-width:auto, so it holds the leader's full
					 name width and the truncate below it never gets to act. -->
				<div class="flex min-w-0 items-center gap-3">
					<CardImage name={report.leader} type="Leader" class="h-28 w-42 shrink-0 bg-muted" />
					<!-- Both halves of the archetype in art, not just the leader: the page
						 is about one leader/base pair, and the pair is what the reader has
						 to recognise. -->
					<CardImage
						name={report.base}
						type="Base"
						class="hidden h-28 w-42 shrink-0 sm:flex"
						tint={aspectSurface(report.aspect)}
					/>
					<div class="flex min-w-0 flex-col">
						<span class="truncate font-semibold" title={report.leader}>{report.leader}</span>
						<span class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
							<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(report.aspect)}"></span>
							<span class="truncate">{report.base}</span>
						</span>
					</div>
				</div>
				<div class="flex flex-col items-end">
					<span class="text-xs text-muted-foreground">{m.cards_baseline()}</span>
					<span class="text-xl font-semibold tabular-nums">
						{report.baseline.winPercentage.toFixed(1)}%
					</span>
					<span class="text-xs text-muted-foreground tabular-nums">
						{decksLabel(report.baseline.decks)} · {matchesLabel(report.baseline.matches)}
					</span>
				</div>
			</div>
		{/if}
	</Card>

	{#if report && report.cards.length > 0}
		<p class="text-sm text-muted-foreground">
			{m.cards_hint()}
		</p>

		<div class="overflow-x-auto rounded-lg border border-border">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-border bg-muted/50 text-muted-foreground">
					<!-- A rule under the zone row: without it "Main" and "Side" sit
						 directly on top of the 1/2/3 counts and read as one heading
						 stack rather than as a heading and its sub-headings. -->
					<tr class="[&>th]:border-b [&>th]:border-border/60">
						<th class="px-3 py-3 font-medium sm:px-4">{m.cards_column_card()}</th>
						<th
							class="border-l border-border px-2 py-2 text-center font-medium"
							colspan={quantities.length}
						>
							{m.cards_main()}
						</th>
						<th
							class="border-l border-border px-2 py-2 text-center font-medium"
							colspan={quantities.length}
						>
							{m.cards_side()}
						</th>
					</tr>
					<tr>
						<!-- Naming this row is what makes the bare 1/2/3 above the columns
							 read as copies of the card rather than as some other count. -->
						<th class="px-3 py-1.5 text-xs font-medium sm:px-4">{m.cards_copies()}</th>
						<!-- Every column carries a rule; the one starting each zone is the
							 full-strength one, so main and side stay visually separate. -->
						{#each quantities as quantity, i (`main-${quantity}`)}
							<th
								class="border-l px-2 py-1.5 text-right text-xs font-medium {i === 0
									? 'border-border'
									: 'border-border/50'}"
							>
								{quantity}
							</th>
						{/each}
						{#each quantities as quantity, i (`side-${quantity}`)}
							<th
								class="border-l px-2 py-1.5 text-right text-xs font-medium {i === 0
									? 'border-border'
									: 'border-border/50'}"
							>
								{quantity}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-border">
					{#each report.cards as card (card.name)}
						<tr class="hover:bg-accent/50">
							<td class="px-3 py-2 sm:px-4">
								<div class="flex items-center gap-2.5">
									<CardImage name={card.name} class="h-18 w-13 shrink-0 bg-muted" />
									<div class="flex min-w-0 flex-col leading-tight">
										<span class="block max-w-48 truncate" title={card.name}>{card.name}</span>
										<span class="text-xs text-muted-foreground">
											{decksLabel(card.decks)}
										</span>
									</div>
								</div>
							</td>
							{#each quantities as quantity (`m${quantity}`)}
								{@render cell(card, 'main', quantity)}
							{/each}
							{#each quantities as quantity (`s${quantity}`)}
								{@render cell(card, 'side', quantity)}
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if report}
		<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
	{/if}
</div>
