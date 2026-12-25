<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { bandOf, cardParts, INCLUSION_BANDS, type BandId } from '$lib/archetype';
	import { confidenceFloor, WEAK_CLASS } from '$lib/confidence';
	import { heatStyle } from '$lib/heat';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import { SIGNATURE_COUNT, SIGNATURE_LIFT, SIGNATURE_MIN_INCLUSION } from '$shared/meta';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent, signed } from '$lib/figures';

	type Report = Registry['meta.meta.deck_cards']['types']['response']['data'];
	type CardRow = Report['cards'][number];
	type Zone = 'main' | 'side';

	/**
	 * Every card the archetype runs: how many lists run it, in how many copies, and
	 * whether the lists that do win more than the ones that do not.
	 *
	 * One zone at a time. Side by side, the main deck and the sideboard each had half a
	 * screen and neither had room for a card's name.
	 */
	interface Props {
		report: Report;
		/** The figures cover one matchup only: a slice of a slice, so nothing is judged on it. */
		versus?: boolean;
	}

	let { report, versus = false }: Props = $props();

	let zone = $state<Zone>('main');
	let detailed = $state(false);

	const lists = $derived(report.baseline.decks);
	/** Under this many games a single matchup says how somebody played, not the card. */
	const VERSUS_MIN_GAMES = 30;
	const thin = $derived(versus && report.baseline.games < VERSUS_MIN_GAMES);

	/**
	 * Read off the zone split, never the whole card: `card.decks` counts a list running
	 * it anywhere, so a main-deck staple with one sideboard copy read as 100% in the
	 * sideboard.
	 */
	const splitOf = (card: CardRow) => card.zones.find((split) => split.zone === zone) ?? null;
	const decksOf = (card: CardRow) => splitOf(card)?.decks ?? 0;
	const inclusionOf = (card: CardRow) => (lists > 0 ? (decksOf(card) / lists) * 100 : 0);

	/** The cards this deck is known by: the ones its colours play the least elsewhere. */
	const signatures = $derived.by(() => {
		if (zone !== 'main') return new Set<string>();
		const distinctive = report.cards
			.filter((card) => (card.lift ?? 0) >= SIGNATURE_LIFT)
			.filter((card) => inclusionOf(card) >= SIGNATURE_MIN_INCLUSION)
			.sort((a, b) => (b.lift ?? 0) - (a.lift ?? 0) || decksOf(b) - decksOf(a));
		return new Set(distinctive.slice(0, SIGNATURE_COUNT).map((card) => card.name));
	});

	/** Lists running each number of copies in this zone, fewest copies first. */
	const copiesOf = (card: CardRow) =>
		card.copies.filter((copy) => copy.zone === zone).sort((a, b) => a.quantity - b.quantity);

	/** The count most lists settle on, which is what "how many do I play" asks. */
	const usualCopies = (card: CardRow) =>
		copiesOf(card).reduce((best, copy) => (copy.decks > best.decks ? copy : best)).quantity;

	const quantities = $derived(
		[...new Set(report.cards.flatMap((card) => copiesOf(card).map((copy) => copy.quantity)))].sort(
			(a, b) => a - b
		)
	);

	/**
	 * Both sides of the comparison are floored: a card in one list of 150 would
	 * otherwise print one afternoon's results as a fifteen-point swing. On lists as well
	 * as games, because two players who went deep clear the games floor while measuring
	 * how two people played.
	 */
	const floor = $derived.by(() => {
		const splits = report.cards.map(splitOf).filter((split) => split !== null);
		return {
			games: confidenceFloor(
				splits.map((split) => split.games),
				4
			),
			lists: confidenceFloor(
				splits.map((split) => split.decks),
				3
			)
		};
	});

	type Delta = { value: number } | { reason: string };

	function deltaOf(card: CardRow): Delta {
		const split = splitOf(card);
		if (!split || !split.without) return { reason: m.archetype_delta_none() };
		if (thin || split.games < floor.games || split.decks < floor.lists) {
			return { reason: m.archetype_delta_thin() };
		}
		if (split.without.games < floor.games || split.without.decks < floor.lists) {
			return { reason: m.archetype_delta_universal() };
		}
		return { value: split.winPercentage - split.without.winPercentage };
	}

	const minDecksToRead = $derived(confidenceFloor([lists], 3));
	const rateClass = (split: { decks: number }) =>
		thin || split.decks < minDecksToRead ? WEAK_CLASS : '';

	/** Tinted against the archetype's own rate, since every row here is that archetype. */
	const copyStyle = (copy: { decks: number; winPercentage: number }) =>
		thin || copy.decks < minDecksToRead
			? ''
			: heatStyle(50 + (copy.winPercentage - report.baseline.winPercentage));

	const bands = $derived.by(() => {
		const rows = report.cards
			.filter((card) => decksOf(card) > 0)
			.sort((a, b) => decksOf(b) - decksOf(a) || a.name.localeCompare(b.name));
		return INCLUSION_BANDS.map((band) => ({
			id: band.id as BandId,
			cards: rows.filter((card) => bandOf(inclusionOf(card)) === band.id)
		})).filter((group) => group.cards.length > 0);
	});

	const BAND_LABEL: Record<BandId, () => string> = {
		core: m.archetype_band_core,
		common: m.archetype_band_common,
		flex: m.archetype_band_flex
	};
	const BAND_HINT: Record<BandId, () => string> = {
		core: () => m.archetype_band_core_hint({ min: INCLUSION_BANDS[0].min }),
		common: () =>
			m.archetype_band_common_hint({ min: INCLUSION_BANDS[1].min, max: INCLUSION_BANDS[0].min }),
		flex: () => m.archetype_band_flex_hint({ max: INCLUSION_BANDS[1].min })
	};

	const zoneSegments = $derived([
		{ id: 'main', label: m.archetype_zone_main() },
		{ id: 'side', label: m.archetype_zone_side() }
	]);
</script>

<div class="flex flex-col gap-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<Segmented
			label={m.archetype_column_card()}
			segments={zoneSegments}
			value={zone}
			onchange={(id) => (zone = id as Zone)}
		/>
		<label class="hidden min-h-9 items-center gap-2 text-sm text-muted-foreground sm:flex">
			<input type="checkbox" class="size-4 accent-primary" bind:checked={detailed} />
			{m.archetype_copies_detail()}
		</label>
	</div>

	{#if thin}
		<p class="text-sm text-warning">{m.cards_versus_thin({ games: report.baseline.games })}</p>
	{/if}

	<div class="overflow-x-auto rounded-lg border border-border bg-card">
		<table class="w-full text-left text-sm">
			<thead class="bg-muted text-[0.8125rem] text-muted-foreground">
				<tr
					class="[&>th]:h-10 [&>th]:px-1.5 [&>th]:font-medium [&>th]:whitespace-nowrap sm:[&>th]:px-2.5"
				>
					<th class="w-full">{m.archetype_column_card()}</th>
					<th class="text-right">{m.archetype_column_copies()}</th>
					<th class="text-right">{m.archetype_column_inclusion()}</th>
					{#if detailed}
						{#each quantities as quantity (quantity)}
							<th class="hidden text-right sm:table-cell">
								{m.archetype_copies_of({ count: quantity })}
							</th>
						{/each}
					{/if}
					<th class="hidden text-right sm:table-cell">{m.archetype_column_with()}</th>
					<th class="hidden text-right sm:table-cell">{m.cards_without()}</th>
					<th class="text-right">{m.archetype_column_delta()}</th>
				</tr>
			</thead>
			{#each bands as band (band.id)}
				<tbody class="divide-y divide-border/60 border-t border-border">
					<tr>
						<td class="px-2.5 pt-4 pb-2" colspan={6 + quantities.length}>
							<span class="font-display text-base font-semibold">{BAND_LABEL[band.id]()}</span>
							<span class="ml-1 text-muted-foreground">{BAND_HINT[band.id]()}</span>
						</td>
					</tr>
					{#each band.cards as card (card.name)}
						{@const split = splitOf(card)}
						{@const delta = deltaOf(card)}
						{@const parts = cardParts(card.name)}
						<tr class="hover:bg-accent/40 [&>td]:px-1.5 [&>td]:py-1.5 sm:[&>td]:px-2.5">
							<!-- No width of its own: the cell takes what the figures leave, and the
								 name is cut inside it instead of pushing them off the screen. -->
							<td class="w-full max-w-0 min-w-32 sm:min-w-64">
								<div class="flex min-w-0 items-center gap-2.5">
									<CardImage
										name={card.name}
										shape="strip"
										class="h-9 w-12 shrink-0 rounded-[5px] sm:w-16"
										alt=""
									/>
									<CardName name={card.name} class="flex flex-col leading-tight">
										<span class="truncate font-medium">{parts.character}</span>
										{#if parts.subtitle}
											<span class="truncate text-xs text-muted-foreground">{parts.subtitle}</span>
										{/if}
									</CardName>
									{#if signatures.has(card.name)}
										<span
											class="hidden rounded border border-primary/50 px-1.5 text-xs text-primary sm:inline"
											title={m.archetype_signature_title({ lift: decimal(card.lift ?? 0) })}
										>
											{m.archetype_signature()}
										</span>
									{/if}
								</div>
							</td>
							<td class="text-right font-semibold tabular-nums">{usualCopies(card)}</td>
							<td
								class="text-right tabular-nums"
								title={m.archetype_inclusion_detail({ decks: decksOf(card), total: lists })}
							>
								{percent(inclusionOf(card), 0)}
							</td>
							{#if detailed}
								{#each quantities as quantity (quantity)}
									{@const copy = copiesOf(card).find((entry) => entry.quantity === quantity)}
									<td
										class="hidden text-right leading-tight tabular-nums sm:table-cell"
										style={copy ? copyStyle(copy) : ''}
									>
										{#if copy}
											<span class={rateClass(copy)}>{percent(copy.winPercentage, 0)}</span>
											<span class="block text-xs text-muted-foreground">
												{m.archetype_lists_count({ count: copy.decks })}
											</span>
										{:else}
											<span class="text-muted-foreground/60">·</span>
										{/if}
									</td>
								{/each}
							{/if}
							<td class="hidden text-right tabular-nums sm:table-cell">
								{#if split}
									<span class={rateClass(split)}>{percent(split.winPercentage, 0)}</span>
								{/if}
							</td>
							<td class="hidden text-right text-muted-foreground tabular-nums sm:table-cell">
								{split?.without ? percent(split.without.winPercentage, 0) : '—'}
							</td>
							<td class="text-right whitespace-nowrap">
								{#if 'value' in delta}
									<span
										class="font-semibold tabular-nums {delta.value >= 0
											? 'text-success'
											: 'text-destructive'}"
									>
										{signed(delta.value)}
									</span>
								{:else}
									<span class="text-xs text-muted-foreground max-sm:hidden">{delta.reason}</span>
									<span class="text-muted-foreground sm:hidden" title={delta.reason}>—</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			{:else}
				<tbody>
					<tr>
						<td class="px-4 py-6 text-muted-foreground" colspan={6 + quantities.length}>
							<StateMessage state="empty" />
						</td>
					</tr>
				</tbody>
			{/each}
		</table>
	</div>
</div>
