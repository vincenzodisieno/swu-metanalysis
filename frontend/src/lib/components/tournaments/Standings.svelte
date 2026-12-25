<script lang="ts">
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { archetypePath } from '$lib/archetype';
	import { matchesSearch } from '$lib/search';
	import type { CsvColumn } from '$lib/csv';
	import Button from '$lib/components/common/Button.svelte';
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import SearchField from '$lib/components/common/SearchField.svelte';
	import InProgress from './InProgress.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
	type Entry = Tournament['entries'][number];

	/** Everybody who played, in the order they finished, with the cut drawn where it fell. */
	let { tournament }: { tournament: Tournament } = $props();

	let search = $state('');
	let showAll = $state(false);
	const ROWS = 32;

	const found = $derived(
		tournament.entries.filter((entry) =>
			matchesSearch(`${entry.playerName} ${entry.leader} ${entry.base}`, search)
		)
	);
	const shown = $derived(showAll || search ? found : found.slice(0, ROWS));

	/** Under the last one in, and only while the list is the whole one in order. */
	const isLastIn = (entry: Entry) =>
		!search &&
		tournament.finished &&
		tournament.cutSize !== null &&
		entry.rank === tournament.cutSize;

	const recordOf = ({ record }: Entry) =>
		record ? `${record.wins}-${record.losses}${record.draws > 0 ? `-${record.draws}` : ''}` : '—';

	const CSV_COLUMNS: CsvColumn<Entry>[] = [
		{ label: m.csv_rank(), value: (entry) => entry.rank },
		{ label: m.csv_player(), value: (entry) => entry.playerName },
		{ label: m.csv_wins(), value: (entry) => entry.record?.wins },
		{ label: m.csv_losses(), value: (entry) => entry.record?.losses },
		{ label: m.csv_draws(), value: (entry) => entry.record?.draws },
		{ label: m.csv_leader(), value: (entry) => entry.leader },
		{ label: m.csv_base(), value: (entry) => entry.base },
		{ label: m.csv_aspect(), value: (entry) => entry.aspect }
	];
</script>

{#if !tournament.finished}
	<div class="flex flex-col gap-1">
		<InProgress class="text-sm font-medium" />
		<p class="max-w-[75ch] text-sm text-muted-foreground">
			{m.tournaments_leaderboard_provisional()}
		</p>
	</div>
{/if}

<div class="flex flex-wrap items-center justify-between gap-2">
	<SearchField bind:value={search} placeholder={m.tournament_find()} />
	<CsvButton
		filename={`tournament-${tournament.id}-standings`}
		columns={CSV_COLUMNS}
		rows={tournament.entries}
	/>
</div>

<div class="overflow-hidden rounded-lg border border-border bg-card">
	<div
		class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
	>
		<span class="w-7 text-right">#</span>
		<span class="flex-1 sm:flex-none sm:basis-56">{m.tournaments_player()}</span>
		<span class="hidden flex-1 sm:block">{m.meta_deck()}</span>
		<span class="w-16 text-right">{m.meta_record()}</span>
		<span class="w-9 sm:w-20"></span>
	</div>
	<ol class="divide-y divide-border/60">
		{#each shown as entry (entry.id)}
			<li class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40">
				<span
					class="w-7 shrink-0 text-right text-sm tabular-nums {(entry.rank ?? 99) <= 3
						? 'font-semibold'
						: 'text-muted-foreground'}"
				>
					{entry.rank ?? '—'}
				</span>
				<div class="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
					<a
						href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
						class="min-w-0 truncate font-medium hover:underline sm:basis-53"
						title={entry.playerName}
					>
						{entry.playerName}
					</a>
					{#if entry.leader === 'Unknown'}
						<span class="flex-1 text-sm text-muted-foreground">{m.tournament_deck_unknown()}</span>
					{:else}
						<a
							href={archetypePath(entry.leader, entry.base)}
							class="flex min-w-0 flex-1 hover:underline"
						>
							<DeckName leader={entry.leader} base={entry.base} aspect={entry.aspect} />
						</a>
					{/if}
				</div>
				<span class="w-16 shrink-0 text-right font-medium tabular-nums">{recordOf(entry)}</span>
				<span class="flex w-9 shrink-0 justify-end sm:w-20">
					{#if entry.cardCount > 0}
						<a
							href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
							class="inline-flex min-h-9 items-center gap-1.5 text-sm text-primary hover:underline"
							aria-label={m.tournament_open_list({ player: entry.playerName })}
						>
							<ScrollText class="size-4" aria-hidden="true" />
							<span class="hidden sm:inline">{m.tournament_list()}</span>
						</a>
					{/if}
				</span>
			</li>
			{#if isLastIn(entry)}
				<li class="bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
					{m.tournament_cut_line({ cut: tournament.cutSize ?? 0 })}
				</li>
			{/if}
		{:else}
			<li class="px-3 py-6 text-sm text-muted-foreground">{m.common_no_results()}</li>
		{/each}
	</ol>
</div>

{#if shown.length < found.length}
	<div>
		<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
			{m.tournament_show_all({ count: found.length })}
		</Button>
	</div>
{/if}
