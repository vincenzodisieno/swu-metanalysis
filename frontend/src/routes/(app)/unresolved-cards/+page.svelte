<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { Registry } from '$api-registry/schema';

	type Unresolved = Registry['cards.cards.unresolved']['types']['response']['data'][number];

	let names = $state<Unresolved[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	$effect(() => {
		untrack(async () => {
			const [result, error] = await api.request('cards.cards.unresolved', {}).safe();
			loading = false;
			if (error) {
				loadError = true;
				return;
			}
			names = result.data;
		});
	});

	/*
	 * Where the name was scraped from, which is what decides how much it costs.
	 * A missing leader or base takes its deck out of the archetype table
	 * altogether; a missing decklist slot only costs that card its picture.
	 */
	const slotLabels = $derived<Record<Unresolved['slot'], string>>({
		leader: m.unresolved_slot_leader(),
		base: m.unresolved_slot_base(),
		deck: m.unresolved_slot_deck()
	});

	const slotVariants: Record<Unresolved['slot'], 'destructive' | 'warning' | 'outline'> = {
		leader: 'destructive',
		base: 'destructive',
		deck: 'warning'
	};

	const totalEntries = $derived(names.reduce((sum, entry) => sum + entry.entries, 0));
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.unresolved_title()} subtitle={m.unresolved_subtitle()} />

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if loading}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else if names.length === 0}
		<p class="text-sm text-muted-foreground">{m.unresolved_empty()}</p>
	{:else}
		<p class="text-sm text-muted-foreground">
			{m.unresolved_count({ names: names.length, entries: totalEntries })}
		</p>

		<div class="flex flex-col gap-3">
			{#each names as entry (`${entry.slot}|${entry.name}`)}
				<Card>
					<div class="flex flex-col gap-3">
						<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
							<!-- The name exactly as it was scraped, monospaced: the whole point
								 is to see a trailing space or a swapped letter. -->
							<code class="text-sm font-semibold break-all">{entry.name}</code>
							<Badge variant={slotVariants[entry.slot]}>{slotLabels[entry.slot]}</Badge>
							<span class="text-xs text-muted-foreground">
								{m.unresolved_seen({
									entries: entry.entries,
									tournaments: entry.tournaments
								})}
								{#if entry.lastSeen}
									· {m.unresolved_last_seen({ date: formatDate(entry.lastSeen) })}
								{/if}
							</span>
						</div>

						<ul class="flex flex-col gap-1 text-xs">
							{#each entry.decks as deck (deck.entryId)}
								<li class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
									<a
										href={resolve('/(app)/entries/[id]', { id: String(deck.entryId) })}
										class="font-medium text-primary hover:underline"
									>
										{deck.player ?? m.unresolved_unknown_player()}
									</a>
									<a
										href={resolve('/(app)/tournaments/[id]', { id: String(deck.tournamentId) })}
										class="text-muted-foreground hover:underline"
									>
										{deck.tournament}
									</a>
									{#if deck.date}
										<span class="text-muted-foreground">{formatDate(deck.date)}</span>
									{/if}
								</li>
							{/each}
							{#if entry.entries > entry.decks.length}
								<li class="text-muted-foreground">
									{m.unresolved_more({ count: entry.entries - entry.decks.length })}
								</li>
							{/if}
						</ul>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>
