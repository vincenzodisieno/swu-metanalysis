<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import CardRows, { type CardFigure } from '$lib/components/home/CardRows.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent, signed } from '$lib/figures';
	import { formatCount, formatDate } from '$lib/utils';

	type Report = Registry['tournaments.tournaments.cards']['types']['response']['data'];
	type Row = Report['mostPlayed'][number];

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
				.request('tournaments.tournaments.cards', { params: { id: String(id) } })
				.safe();
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;
		});
	});

	const groups = $derived.by(() => {
		if (!report) return [];
		const played = report.mostPlayed.map((row) =>
			figureOf(
				row,
				m.tournament_cards_copies({ decks: row.decks, copies: decimal(row.averageCopies) })
			)
		);
		const own = report.standOut.map((row) =>
			figureOf(
				row,
				m.tournament_cards_versus_field({
					field: decimal(row.fieldShare ?? 0, 0),
					delta: signed(row.delta ?? 0, 0)
				})
			)
		);
		return [
			{
				title: m.tournament_cards_stand_out(),
				note: report.field
					? m.tournament_cards_stand_out_hint({
							set: report.field.set,
							decks: formatCount(report.field.lists),
							until: formatDate(report.field.until)
						})
					: m.tournament_meta_gaps_no_field(),
				cards: own
			},
			{
				title: m.tournament_cards_most_played(),
				note: m.tournament_cards_most_played_hint({ decks: report.decks }),
				cards: played
			}
		];
	});

	const figureOf = (row: Row, detail: string): CardFigure => ({
		id: row.cardId,
		name: row.name,
		detail,
		figure: percent(row.share, 0)
	});
</script>

{#if loadError}
	<StateMessage state="error" />
{:else if report?.decks === 0}
	<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
		{m.tournament_cards_empty()}
	</p>
{:else if !report}
	<div class="grid gap-6 lg:grid-cols-2">
		<Skeleton class="h-96 w-full" rounded="md" />
		<Skeleton class="h-96 w-full" rounded="md" />
	</div>
{:else}
	<!-- items-start: the two lists are not the same length, and stretching the
		 shorter one to the taller leaves a column of empty card. -->
	<div class="grid items-start gap-6 lg:grid-cols-2">
		{#each groups as group (group.title)}
			<section class="flex min-w-0 flex-col gap-2">
				<div>
					<h2 class="font-display text-lg font-semibold">{group.title}</h2>
					<p class="text-sm text-pretty text-muted-foreground">{group.note}</p>
				</div>
				<CardRows
					groups={[{ title: '', cards: group.cards }]}
					empty={m.tournament_cards_stand_out_none()}
				/>
			</section>
		{/each}
	</div>
{/if}
