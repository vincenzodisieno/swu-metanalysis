<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import type { Registry } from '$api-registry/schema';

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

	const pct = (value: number) => `${value.toFixed(0)}%`;
	const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(0)}`;
</script>

{#snippet cardRow(row: Row, detail: string)}
	<li class="flex min-w-0 items-center gap-2 py-1.5 text-sm">
		<CardImage name={row.name} class="h-12 w-9 shrink-0 rounded bg-muted" />
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			{#if row.cardId === null}
				<CardName name={row.name} />
			{:else}
				<a
					href={resolve('/(site)/(public)/cards/[id]', { id: String(row.cardId) })}
					class="min-w-0 truncate hover:underline"
				>
					<CardName name={row.name} />
				</a>
			{/if}
			<span class="truncate text-xs text-muted-foreground tabular-nums">{detail}</span>
		</span>
		<span class="w-12 shrink-0 text-right font-semibold tabular-nums">{pct(row.inclusion)}</span>
	</li>
{/snippet}

{#if loadError}
	<p class="text-sm text-destructive">{m.common_error_loading()}</p>
{:else if report === null}
	<div class="grid gap-4 lg:grid-cols-2">
		{#each { length: 2 }, block (block)}
			<Skeleton class="h-72 w-full" rounded="md" />
		{/each}
	</div>
{:else if report.decks === 0}
	<p class="text-sm text-muted-foreground">{m.tournament_cards_empty()}</p>
{:else}
	<!-- items-start: the two lists are not the same length, and stretching the
		 shorter one to the taller leaves a column of empty card. -->
	<div class="grid items-start gap-6 lg:grid-cols-2">
		<div class="flex min-w-0 flex-col gap-2">
			<h3 class="text-sm font-medium">{m.tournament_cards_most_played()}</h3>
			<p class="text-xs text-muted-foreground">
				{m.tournament_cards_most_played_hint({ decks: report.decks })}
			</p>
			<ul class="flex flex-col divide-y divide-border/60">
				{#each report.mostPlayed as row (row.name)}
					{@render cardRow(
						row,
						m.tournament_cards_copies({
							decks: row.decks,
							copies: row.averageCopies.toFixed(1)
						})
					)}
				{/each}
			</ul>
		</div>

		<div class="flex min-w-0 flex-col gap-2">
			<h3 class="text-sm font-medium">{m.tournament_cards_stand_out()}</h3>
			<!-- The half worth opening the page for: the same cards read against the
				 field this event belongs to, so what the room brought that the format
				 does not is the thing on screen. -->
			<p class="text-xs text-muted-foreground">
				{m.tournament_cards_stand_out_hint({
					set: report.field.set ?? '—',
					decks: report.fieldDecks
				})}
			</p>
			{#if report.standOut.length === 0}
				<p class="text-sm text-muted-foreground">{m.tournament_cards_stand_out_none()}</p>
			{:else}
				<ul class="flex flex-col divide-y divide-border/60">
					{#each report.standOut as row (row.name)}
						{@render cardRow(
							row,
							m.tournament_cards_versus_field({
								field: (row.fieldInclusion ?? 0).toFixed(0),
								delta: signed(row.delta ?? 0)
							})
						)}
					{/each}
				</ul>
			{/if}
		</div>
	</div>
{/if}
