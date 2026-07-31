<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { BASE_COLOR_MAP, type BaseArchetype, type BaseColor } from '$shared/star_wars';
	import type { Registry } from '$api-registry/schema';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	let decks = $state<DeckScore[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	const dotClass: Record<BaseColor, string> = {
		blue: 'bg-blue-500',
		green: 'bg-green-500',
		red: 'bg-red-500',
		yellow: 'bg-yellow-500',
		gray: 'bg-gray-400'
	};

	function baseColor(base: string): BaseColor {
		return BASE_COLOR_MAP[base as BaseArchetype] ?? 'gray';
	}

	async function load() {
		loading = true;
		loadError = false;
		const [result, error] = await api.request('meta.meta.deck_scores', {}).safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		decks = result.data;
	}

	$effect(() => {
		load();
	});
</script>

{#snippet rankCell(deck: DeckScore)}
	<span class="text-muted-foreground">{decks.indexOf(deck) + 1}</span>
{/snippet}

{#snippet deckCell(deck: DeckScore)}
	<div class="flex items-center gap-2">
		<span class="h-2.5 w-2.5 shrink-0 rounded-full {dotClass[baseColor(deck.base)]}"></span>
		<div class="flex flex-col">
			<span class="font-medium">{deck.leader}</span>
			<span class="text-xs text-muted-foreground">{deck.base}</span>
		</div>
	</div>
{/snippet}

{#snippet matchesCell(deck: DeckScore)}
	{deck.totalMatches}
{/snippet}

{#snippet winCell(deck: DeckScore)}
	<span class="tabular-nums">{deck.rawWinPercentage.toFixed(1)}%</span>
{/snippet}

{#snippet metaCell(deck: DeckScore)}
	<span class="tabular-nums">{deck.metaPercentage.toFixed(1)}%</span>
{/snippet}

{#snippet scoreCell(deck: DeckScore)}
	<div class="flex flex-col items-end">
		<span class="font-semibold tabular-nums">{deck.totalScore.toFixed(1)}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{deck.winScore.toFixed(0)} + {deck.metaScore.toFixed(0)}
		</span>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.meta_title()}</h1>
		<p class="text-sm text-muted-foreground">{m.meta_subtitle()}</p>
	</div>

	<Table
		columns={[
			{ key: 'rank', header: m.meta_rank(), cell: rankCell },
			{ key: 'deck', header: m.meta_deck(), cell: deckCell },
			{ key: 'matches', header: m.meta_matches(), cell: matchesCell },
			{ key: 'win', header: m.meta_win_rate(), cell: winCell },
			{ key: 'meta', header: m.meta_share(), cell: metaCell },
			{
				key: 'score',
				header: m.meta_score(),
				cell: scoreCell,
				class: 'text-right'
			} satisfies Column<DeckScore>
		]}
		rows={decks}
		rowKey={(deck) => `${deck.leader}\n${deck.base}`}
		{loading}
		error={loadError}
	/>
</div>
