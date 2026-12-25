<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { matchesSearch } from '$lib/search';
	import { formatDate } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import SearchField from '$lib/components/common/SearchField.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.show']['types']['response']['data'];
	type PlayerEvent = Player['tournaments'][number];

	/** Every event somebody played: how it went, with what. */
	let { events }: { events: PlayerEvent[] } = $props();

	let search = $state('');
	let showAll = $state(false);
	const ROWS = 15;

	const found = $derived(
		events.filter((event) =>
			matchesSearch(
				`${event.type} ${event.set} ${event.format} ${event.country} ${event.leader} ${event.base}`,
				search
			)
		)
	);
	const shown = $derived(showAll || search ? found : found.slice(0, ROWS));

	const recordOf = (event: PlayerEvent) =>
		`${event.wins}-${event.losses}${event.draws > 0 ? `-${event.draws}` : ''}`;
	const known = (event: PlayerEvent) => event.leader !== null && event.leader !== 'Unknown';

	/** The first tenth of a room, or the winner of any: the finishes worth finding again. */
	const stands = (event: PlayerEvent) =>
		event.finished &&
		event.placement !== null &&
		(event.placement === 1 || event.placement <= event.players / 10);
</script>

<section class="flex min-w-0 flex-col gap-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="font-display text-lg font-semibold">
			{m.players_events_title({ count: events.length })}
		</h2>
		{#if events.length > ROWS}
			<SearchField bind:value={search} placeholder={m.players_events_find()} />
		{/if}
	</div>
	<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each shown as event (event.id)}
			<li class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40">
				<!-- The field size travels with the placement: 12th is a good day in a room of
					 200 and a bad one in a room of 14. -->
				<span class="flex w-11 shrink-0 flex-col items-center leading-tight tabular-nums">
					{#if event.finished}
						<span
							class="font-display text-lg leading-6 font-semibold {stands(event)
								? 'text-success'
								: ''}"
						>
							{event.placement ?? '—'}
						</span>
						<span class="text-xs text-muted-foreground">
							{m.players_event_of({ players: event.players })}
						</span>
					{:else}
						<InProgress class="text-xs" />
					{/if}
				</span>
				<div class="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-3">
					<a
						href={resolve('/(site)/(public)/tournaments/[id]', { id: String(event.id) })}
						class="flex min-w-0 flex-1 flex-col leading-tight hover:underline"
					>
						<span class="flex min-w-0 items-center gap-1.5 font-medium">
							<CountryFlag country={event.country} />
							<span class="truncate">{event.type}</span>
						</span>
						<span class="truncate text-xs text-muted-foreground tabular-nums">
							{formatDate(typeof event.date === 'string' ? event.date : null)} · {event.set} · {event.format}
						</span>
					</a>
					{#if known(event)}
						<svelte:element
							this={event.entryId ? 'a' : 'span'}
							href={event.entryId
								? resolve('/(site)/(public)/entries/[id]', { id: String(event.entryId) })
								: undefined}
							class="flex min-w-0 hover:underline md:w-60"
						>
							<DeckName
								leader={event.leader ?? ''}
								base={event.base ?? ''}
								aspect={event.aspect}
								subtitle={false}
								size="sm"
							/>
						</svelte:element>
					{:else}
						<span class="text-sm text-muted-foreground md:w-60">{m.tournament_deck_unknown()}</span>
					{/if}
				</div>
				<span class="w-14 shrink-0 text-right font-medium tabular-nums">{recordOf(event)}</span>
			</li>
		{:else}
			<li class="px-3 py-6 text-sm text-muted-foreground">{m.common_no_results()}</li>
		{/each}
	</ul>
	{#if shown.length < found.length}
		<div>
			<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
				{m.players_events_all({ count: found.length })}
			</Button>
		</div>
	{/if}
</section>
