<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import Button from '$lib/components/common/Button.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import type { Registry } from '$api-registry/schema';

	type Season = Registry['organizers.organizers.season']['types']['response']['data'];
	type Standing = Season['standings'][number];

	/** Everybody who played at this organizer's events, by the points they took there. */
	let { season }: { season: Season } = $props();

	const ALL = 'all';
	const ROWS = 20;
	let showAll = $state(false);
	const shown = $derived(showAll ? season.standings : season.standings.slice(0, ROWS));

	const options = $derived([
		...season.sets.map((set) => ({ value: set, label: set })),
		{ value: ALL, label: m.season_all() }
	]);

	/** In the address, so the link a shop shares opens on the season it means. */
	function choose(set: string) {
		const url = new URL(page.url);
		url.searchParams.set('season', set);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this very page, with one parameter changed
		void goto(url, { replaceState: true, noScroll: true, keepFocus: true });
	}

	const recordOf = (row: Standing) =>
		`${row.wins}-${row.losses}${row.draws > 0 ? `-${row.draws}` : ''}`;
</script>

<section class="flex min-w-0 flex-col gap-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="font-display text-lg font-semibold">{m.season_title()}</h2>
		<Select label={m.season_set()} {options} value={season.set ?? ALL} onchange={choose} />
	</div>
	<p class="max-w-[75ch] text-sm text-muted-foreground">
		{season.events === 1 ? m.season_note_one() : m.season_note({ events: season.events })}
	</p>

	{#if season.standings.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground">
			{m.season_empty()}
		</p>
	{:else}
		<div class="overflow-hidden rounded-lg border border-border bg-card">
			<div
				class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
			>
				<span class="w-7 text-right">#</span>
				<span class="flex-1">{m.season_player()}</span>
				<span class="w-14 text-right max-sm:hidden">{m.season_events()}</span>
				<span class="w-20 text-right max-sm:hidden">{m.season_record()}</span>
				<span class="w-20 text-right max-sm:hidden">{m.season_best()}</span>
				<span class="w-12 text-right">{m.season_points()}</span>
			</div>
			<ol class="divide-y divide-border/60">
				{#each shown as row, index (row.playerId)}
					<li class="flex min-h-11 items-center gap-3 px-3 py-1.5 tabular-nums hover:bg-accent/40">
						<span class="w-7 shrink-0 text-right text-sm text-muted-foreground">{index + 1}</span>
						<a
							href={resolve('/(site)/(public)/players/[id]', { id: String(row.playerId) })}
							class="flex min-w-0 flex-1 flex-col leading-tight hover:underline"
						>
							<span class="truncate font-medium">{row.name}</span>
							<!-- The columns a phone has no room for. -->
							<span class="truncate text-xs text-muted-foreground sm:hidden">
								{recordOf(row)} · {row.events === 1
									? m.following_one_event()
									: m.following_events({ count: row.events })}
							</span>
						</a>
						<span class="w-14 text-right max-sm:hidden">{row.events}</span>
						<span class="w-20 text-right max-sm:hidden">{recordOf(row)}</span>
						<span class="w-20 text-right max-sm:hidden">{row.bestPlacement ?? '—'}</span>
						<span class="w-12 shrink-0 text-right font-display text-lg font-semibold">
							{row.points}
						</span>
					</li>
				{/each}
			</ol>
		</div>
		{#if shown.length < season.standings.length}
			<div>
				<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
					{m.season_show_all({ count: season.standings.length })}
				</Button>
			</div>
		{/if}
	{/if}
</section>
