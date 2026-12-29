<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { archetypePath } from '$lib/archetype';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import type { Registry } from '$api-registry/schema';
	import { percent, signed } from '$lib/figures';
	import { formatCount, formatDate } from '$lib/utils';

	type Report = Registry['tournaments.tournaments.decks']['types']['response']['data'];
	type Deck = Report['decks'][number];
	type Gap = Report['more'][number];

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

	const toneOf = (value: number | null) => {
		if (value === null || Math.abs(value) < 0.05) return 'text-muted-foreground';
		return value > 0 ? 'text-success' : 'text-destructive';
	};
	const keyOf = (deck: Gap) => `${deck.leader}\n${deck.base}`;

	/** The gaps the lists above name: in the table too, the others are chance and stay grey. */
	const telling = $derived(new Set([...(report?.more ?? []), ...(report?.less ?? [])].map(keyOf)));

	const recordOf = ({ wins, losses, draws }: Deck) =>
		draws > 0 ? `${wins}-${losses}-${draws}` : `${wins}-${losses}`;

	const ROWS = 20;
	let showAll = $state(false);
	const shown = $derived(showAll ? decks : decks.slice(0, ROWS));
</script>

{#snippet gapRows(title: string, rows: Gap[])}
	{#if rows.length > 0}
		<div class="overflow-hidden rounded-lg border border-border bg-card">
			<div class="bg-muted px-3 py-1.5 text-[0.8125rem] font-medium text-muted-foreground">
				{title}
			</div>
			<ul class="divide-y divide-border/60">
				{#each rows as deck (keyOf(deck))}
					<li>
						<a
							href={archetypePath(deck.leader, deck.base)}
							class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
						>
							<DeckName
								leader={deck.leader}
								base={deck.base}
								aspect={deck.aspect}
								subtitle={false}
								class="flex-1"
							/>
							<!-- Stacked on a phone, where the two on one line leave no room for the name. -->
							<span
								class="flex shrink-0 flex-col-reverse text-right tabular-nums sm:flex-row sm:items-center sm:gap-3"
							>
								<span class="text-xs text-muted-foreground sm:text-sm">
									{deck.entries === 0
										? m.tournament_meta_none_here({ field: percent(deck.fieldShare) })
										: m.tournament_meta_gap_detail({
												here: percent(deck.share),
												field: percent(deck.fieldShare)
											})}
								</span>
								<span class="font-semibold sm:w-12 {toneOf(deck.delta)}">
									{signed(deck.delta)}
								</span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
{/snippet}

{#if loadError}
	<StateMessage state="error" />
{:else if report === null}
	<Skeleton class="h-96 w-full" rounded="md" />
{:else if decks.length === 0}
	<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
		{m.tournament_meta_empty()}
	</p>
{:else}
	<section class="flex flex-col gap-2">
		<div>
			<h2 class="font-display text-lg font-semibold">{m.tournament_meta_gaps()}</h2>
			{#if report.field}
				<p class="max-w-[75ch] text-sm text-pretty text-muted-foreground">
					{m.tournament_meta_gap_hint({
						set: report.field.set,
						lists: formatCount(report.field.lists),
						events: formatCount(report.field.events),
						until: formatDate(report.field.until)
					})}
				</p>
			{/if}
		</div>
		{#if report.more.length > 0 || report.less.length > 0}
			<!-- items-start: the two lists are rarely the same length. -->
			<div class="grid items-start gap-3 lg:grid-cols-2">
				{@render gapRows(m.tournament_meta_over(), report.more)}
				{@render gapRows(m.tournament_meta_under(), report.less)}
			</div>
		{:else}
			<p class="rounded-lg border border-border bg-card px-4 py-3 text-sm text-pretty">
				{report.field
					? m.tournament_meta_gaps_none({ entries: report.entries })
					: m.tournament_meta_gaps_no_field()}
			</p>
		{/if}
	</section>

	<section class="flex flex-col gap-2">
		<div>
			<h2 class="font-display text-lg font-semibold">{m.tournament_meta_all()}</h2>
			<p class="max-w-[75ch] text-sm text-pretty text-muted-foreground">
				{m.tournament_meta_hint()}
			</p>
		</div>
		<div class="overflow-hidden rounded-lg border border-border bg-card">
			<div
				class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
			>
				<span class="flex-1">{m.meta_deck()}</span>
				<span class="hidden w-16 text-right sm:block">{m.trend_metric_decks()}</span>
				<span class="w-14 text-right">{m.tournament_meta_share()}</span>
				<span class="hidden w-28 text-right sm:block">{m.tournament_meta_field()}</span>
				<span class="w-20 text-right">{m.tournament_meta_win()}</span>
				<span class="hidden w-20 text-right sm:block">{m.tournament_meta_best()}</span>
			</div>
			<ul class="divide-y divide-border/60">
				{#each shown as deck (keyOf(deck))}
					<li>
						<a
							href={archetypePath(deck.leader, deck.base)}
							class="flex items-center gap-3 px-3 py-1.5 tabular-nums hover:bg-accent/40"
						>
							<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} class="flex-1" />
							<span class="hidden w-16 shrink-0 text-right text-sm sm:block">{deck.entries}</span>
							<span class="w-14 shrink-0 text-right font-semibold">{percent(deck.share)}</span>
							<span
								class="hidden w-28 shrink-0 text-right text-sm sm:block {telling.has(keyOf(deck))
									? toneOf(deck.delta)
									: 'text-muted-foreground'}"
							>
								{signed(deck.delta)}
							</span>
							<span class="flex w-20 shrink-0 flex-col text-right text-sm leading-tight">
								{percent(deck.winPercentage)}
								<span class="text-xs text-muted-foreground">
									{recordOf(deck)}
								</span>
							</span>
							<span class="hidden w-20 shrink-0 text-right text-sm sm:block">
								{deck.best ?? '—'}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>
		<div class="flex flex-wrap gap-2">
			{#if shown.length < decks.length}
				<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
					{m.prepare_show_all({ count: decks.length })}
				</Button>
			{/if}
			<Button variant="ghost" size="sm" href={resolve('/meta')}>
				{m.tournament_meta_field_link()}
			</Button>
		</div>
	</section>
{/if}
