<script lang="ts">
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { couldNotBeRead } from '$lib/collection.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { keyOf, type Deck } from './expected-field.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent, signed } from '$lib/figures';

	type Practice = Registry['meta.meta.practice']['types']['response']['data'];
	type Opponent = Practice['opponents'][number];
	type Gap = Practice['practice'][number];

	/**
	 * The reader's own games, from Karabast's export of one deck, held against an average
	 * deck. The file stays in the page: the export is a running total, so the next one
	 * replaces it, and it is far too long to ride in the address with the rest.
	 */
	interface Props {
		q: string;
		field: string;
		country: string | null;
		deck: Deck | null;
	}

	let { q, field, country, deck }: Props = $props();

	let csv = $state<string | null>(null);
	let fileName = $state('');
	let report = $state.raw<Practice | null>(null);
	let loading = $state(false);
	let failure = $state<string | null>(null);

	async function readExport(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		fileName = file.name;
		csv = await file.text();
		// Picking the same file again, once Karabast has more games in it, must read it again.
		input.value = '';
	}

	function clear() {
		csv = null;
		fileName = '';
		failure = null;
		report = null;
	}

	$effect(() => {
		const asked = { q, field, country, deck, csv };
		untrack(() => read(asked));
	});

	type Question = Props & { csv: string | null };

	async function read(asked: Question) {
		if (!asked.csv) return;
		loading = true;
		const [result, error] = await api
			.request('meta.meta.practice', {
				body: {
					q: asked.q,
					field: asked.field || undefined,
					fieldCountry: asked.country ?? undefined,
					leader: asked.deck?.leader,
					base: asked.deck?.base,
					csv: asked.csv
				}
			})
			.safe();
		loading = false;
		if (error) {
			report = null;
			failure = couldNotBeRead(error) ? m.practice_unreadable() : m.common_error_generic();
			return;
		}
		failure = null;
		report = result.data;
	}

	/** Karabast records hardly ever hold a draw, and a column of "0P" is noise. */
	const recordOf = (record: { wins: number; losses: number; draws: number }) =>
		`${record.wins}-${record.losses}${record.draws > 0 ? `-${record.draws}` : ''}`;
	const toneOf = (value: number) =>
		value > 0.5 ? 'text-success' : value < -0.5 ? 'text-destructive' : 'text-muted-foreground';

	/** The verdict on the margin, read off its interval rather than the point. */
	function marginReading({ rated }: Practice): string {
		if (!rated) return '';
		const [low, high] = rated.marginInterval;
		if (low > 0) return m.practice_ahead();
		if (high < 0) return m.practice_behind();
		return m.practice_even();
	}

	const ROWS = 15;
	let showAll = $state(false);
	const opponents = $derived(
		showAll ? (report?.opponents ?? []) : (report?.opponents ?? []).slice(0, ROWS)
	);
</script>

{#snippet figure(label: string, value: string, detail: string, tone = '')}
	<div class="flex min-w-0 flex-col">
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-2xl leading-7 font-semibold tabular-nums {tone}">{value}</dd>
		<dd class="text-xs text-muted-foreground tabular-nums">{detail}</dd>
	</div>
{/snippet}

{#snippet gapRow(gap: Gap)}
	<li class="flex items-center gap-3 px-3 py-1.5">
		<DeckName
			leader={gap.leader}
			base={gap.base}
			aspect={gap.aspect}
			subtitle={false}
			class="flex-1"
		/>
		<span class="flex shrink-0 flex-col items-end text-sm leading-tight tabular-nums">
			{m.practice_gap_games({ games: gap.games, expected: decimal(gap.expectedGames) })}
			<span class="text-xs text-muted-foreground">
				{m.archetype_of_field({ share: decimal(gap.weight) })}
			</span>
		</span>
	</li>
{/snippet}

{#snippet opponentRow(row: Opponent)}
	<li class="flex items-center gap-3 px-3 py-1.5">
		<DeckName
			leader={row.leader}
			base={row.base}
			aspect={row.aspect}
			subtitle={false}
			class="flex-1"
		/>
		{#if row.behind}
			<span
				class="hidden rounded border border-destructive/50 px-1.5 text-xs text-destructive sm:inline"
			>
				{m.practice_behind_badge()}
			</span>
		{/if}
		<span class="flex shrink-0 flex-col items-end leading-tight tabular-nums">
			<span class="font-medium">{recordOf(row)}</span>
			<span class="text-xs text-muted-foreground">
				{row.averagePercentage === null
					? m.practice_opponent_unrated()
					: m.practice_average_short({ average: decimal(row.averagePercentage, 0) })}
			</span>
		</span>
		<span
			class="w-12 shrink-0 text-right font-semibold tabular-nums {row.edge === null
				? 'text-muted-foreground'
				: toneOf(row.edge)}"
		>
			{row.edge === null ? '—' : signed(row.edge)}
		</span>
	</li>
{/snippet}

<div class="flex flex-col gap-5">
	<div class="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
		<p class="max-w-[70ch] text-sm text-pretty text-muted-foreground">{m.practice_hint()}</p>
		<div class="flex flex-wrap items-center gap-2">
			<label
				class="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring hover:opacity-90"
			>
				<Upload class="size-4" aria-hidden="true" />
				{csv ? m.practice_replace() : m.practice_upload()}
				<input type="file" accept=".csv,text/csv" class="sr-only" onchange={readExport} />
			</label>
			{#if csv}
				<span class="max-w-48 truncate text-sm text-muted-foreground" title={fileName}>
					{fileName}
				</span>
				<Button variant="ghost" onclick={clear}>
					<X class="size-4" aria-hidden="true" />
					{m.practice_clear()}
				</Button>
			{/if}
		</div>
		{#if !deck}
			<p class="text-sm text-muted-foreground">{m.practice_deck_hint()}</p>
		{/if}
		{#if failure}
			<p class="text-sm text-destructive">{failure}</p>
		{/if}
	</div>

	{#if loading && !report}
		<Skeleton class="h-40 w-full" rounded="md" />
	{:else if report}
		<dl class="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
			{@render figure(
				m.practice_your_rate(),
				percent(report.winPercentage),
				m.practice_games_record({ games: report.games, record: recordOf(report) })
			)}
			{#if report.rated}
				{@render figure(
					m.practice_average(),
					percent(report.rated.averagePercentage),
					m.practice_average_sample()
				)}
				{@render figure(
					m.practice_margin(),
					signed(report.rated.margin),
					m.practice_margin_sample({
						low: signed(report.rated.marginInterval[0]),
						high: signed(report.rated.marginInterval[1])
					}),
					toneOf(report.rated.margin)
				)}
			{/if}
			{@render figure(
				m.practice_coverage(),
				percent(report.coverage, 0),
				m.practice_coverage_sample()
			)}
		</dl>
		<div class="flex max-w-[70ch] flex-col gap-1.5 text-sm text-pretty">
			{#if report.rated}<p class="font-medium">{marginReading(report)}</p>{/if}
			<p class="text-muted-foreground">{m.practice_caveat()}</p>
			{#if report.unratedGames > 0}
				<p class="text-muted-foreground">{m.practice_unrated({ games: report.unratedGames })}</p>
			{/if}
		</div>

		<section class="flex flex-col gap-2">
			<h3 class="font-display text-lg font-semibold">{m.practice_gaps_title()}</h3>
			{#if report.practice.length === 0}
				<p class="text-sm text-muted-foreground">{m.practice_no_gaps()}</p>
			{:else}
				<ul class="divide-y divide-border/60 rounded-lg border border-border bg-card">
					{#each report.practice as gap (keyOf(gap))}{@render gapRow(gap)}{/each}
				</ul>
			{/if}
		</section>

		<section class="flex flex-col gap-2">
			<div>
				<h3 class="font-display text-lg font-semibold">{m.practice_opponents_title()}</h3>
				<p class="max-w-[70ch] text-sm text-muted-foreground">{m.practice_opponents_hint()}</p>
			</div>
			<ul class="divide-y divide-border/60 rounded-lg border border-border bg-card">
				{#each opponents as row (keyOf(row))}{@render opponentRow(row)}{/each}
			</ul>
			{#if !showAll && report.opponents.length > ROWS}
				<div>
					<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
						{m.prepare_show_all({ count: report.opponents.length })}
					</Button>
				</div>
			{/if}
		</section>
	{/if}
</div>
