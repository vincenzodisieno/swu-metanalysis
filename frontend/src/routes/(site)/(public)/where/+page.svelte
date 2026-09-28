<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Places = Registry['tournaments.tournaments.places']['types']['response']['data'];

	let { data }: PageProps = $props();

	const server = untrack(() => data);

	let places = $state<Places | null>(server.places);
	let country = $state(server.country);
	let loadError = $state(false);

	/** The server answered for the address it was given; see the load. */
	let seeded = server.places !== null;

	$effect(() => {
		const asked = country;
		if (seeded) {
			seeded = false;
			return;
		}

		untrack(async () => {
			places = null;
			const [result, error] = await api
				.request('tournaments.tournaments.places', {
					query: asked === '' ? {} : { country: asked }
				})
				.safe();
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			places = result.data;
		});
	});

	/**
	 * The country is the address.
	 *
	 * Written into the URL rather than kept in a variable so the page somebody
	 * lands on is the page somebody sent them: "where do they play in Italy" has
	 * an answer worth linking to.
	 */
	function pick(next: string) {
		country = next;
		const url = new URL(page.url);
		if (next === '') url.searchParams.delete('country');
		else url.searchParams.set('country', next);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this is the current URL with one search param changed, not a route to resolve
		goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}

	/* Announced events, by the country they will be held in: what is coming is
	   the half of this page somebody can still act on. */
	const upcomingByCountry = $derived.by(() => {
		const byCountry = new SvelteMap<string, Places['upcoming']>();
		for (const event of places?.upcoming ?? []) {
			const list = byCountry.get(event.country) ?? [];
			list.push(event);
			byCountry.set(event.country, list);
		}
		return byCountry;
	});

	const venuesByCountry = $derived.by(() => {
		const byCountry = new SvelteMap<string, Places['venues']>();
		for (const venue of places?.venues ?? []) {
			const list = byCountry.get(venue.country) ?? [];
			list.push(venue);
			byCountry.set(venue.country, list);
		}
		return byCountry;
	});

	const countries = $derived(places?.countries ?? []);
	const selected = $derived(countries.find((row) => row.country === country) ?? null);
</script>

{#snippet venueRow(venue: Places['venues'][number])}
	<li class="flex min-w-0 items-center justify-between gap-3 py-1.5 text-sm">
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			<span class="min-w-0 truncate" title={venue.location}>{venue.location}</span>
			<span class="truncate text-xs text-muted-foreground">
				{#if venue.organizerId !== null && venue.organizer}
					<a
						href={resolve('/(site)/(public)/organizers/[id]', { id: String(venue.organizerId) })}
						class="hover:underline"
					>
						{venue.organizer}
					</a>
					·
				{/if}
				{m.where_venue_detail({
					tournaments: venue.tournaments,
					last: formatDate(venue.lastDate)
				})}
			</span>
		</span>
		<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
			{m.where_venue_players({ players: venue.players })}
		</span>
	</li>
{/snippet}

{#snippet upcomingRow(event: Places['upcoming'][number])}
	<li class="flex min-w-0 items-center gap-3 py-1.5 text-sm">
		<span class="w-20 shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
			{formatDate(event.date)}
		</span>
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			{#if event.infoUrl}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the announcement lives on whoever published it -->
				<a
					href={event.infoUrl}
					target="_blank"
					rel="noreferrer"
					class="flex min-w-0 items-center gap-1 truncate hover:underline"
					title={event.name}
				>
					<span class="truncate">{event.name}</span>
					<ExternalLink class="size-3 shrink-0" aria-hidden="true" />
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<span class="min-w-0 truncate" title={event.name}>{event.name}</span>
			{/if}
			<span class="truncate text-xs text-muted-foreground">{event.city}</span>
		</span>
		<FormatBadge format={event.format} />
	</li>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.where_title()} subtitle={m.where_subtitle()} />

	<!-- A strip of countries rather than a dropdown: the answer to "near me" is
		 one tap away, and the list is short enough to read. -->
	<div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
		<button
			type="button"
			class="shrink-0 rounded-md border px-3 py-1.5 text-sm transition-colors {country === ''
				? 'border-primary bg-primary/10'
				: 'border-border hover:bg-muted'}"
			onclick={() => pick('')}
		>
			{m.where_all_countries()}
		</button>
		{#each countries as row (row.country)}
			<button
				type="button"
				class="flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors {country ===
				row.country
					? 'border-primary bg-primary/10'
					: 'border-border hover:bg-muted'}"
				onclick={() => pick(row.country)}
			>
				<CountryFlag country={row.country} />
				{row.country}
				<span class="text-xs text-muted-foreground tabular-nums">{row.tournaments}</span>
			</button>
		{/each}
	</div>

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if places === null}
		<div class="grid gap-4 lg:grid-cols-2">
			{#each { length: 2 }, block (block)}
				<Skeleton class="h-72 w-full" rounded="md" />
			{/each}
		</div>
	{:else if countries.length === 0}
		<p class="text-sm text-muted-foreground">{m.where_empty()}</p>
	{:else}
		{#if selected}
			<Card>
				<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
					<Stat label={m.where_stat_tournaments()} value={String(selected.tournaments)} />
					<Stat label={m.where_stat_players()} value={String(selected.players)} />
					<Stat
						label={m.where_stat_venues()}
						value={String(venuesByCountry.get(selected.country)?.length ?? 0)}
					/>
					<Stat label={m.where_stat_last()} value={formatDate(selected.lastDate)} />
				</div>
			</Card>
		{/if}

		<!-- items-start: a country with two venues and a country with forty do not
			 belong in boxes of the same height. -->
		<div class="grid items-start gap-4 lg:grid-cols-2">
			<Card class="min-w-0">
				{#snippet header()}
					<h2 class="text-lg font-semibold">{m.where_upcoming()}</h2>
				{/snippet}
				{#if (places.upcoming ?? []).length === 0}
					<p class="text-sm text-muted-foreground">{m.where_upcoming_empty()}</p>
				{:else}
					<div class="flex flex-col gap-4">
						{#each [...upcomingByCountry] as [name, events] (name)}
							<div class="flex min-w-0 flex-col gap-1">
								<h3 class="flex items-center gap-1.5 text-sm font-medium">
									<CountryFlag country={name} />
									{name}
								</h3>
								<ul class="flex flex-col divide-y divide-border/60">
									{#each events as event (`${event.date}\n${event.name}`)}
										{@render upcomingRow(event)}
									{/each}
								</ul>
							</div>
						{/each}
					</div>
				{/if}
			</Card>

			<Card class="min-w-0">
				{#snippet header()}
					<h2 class="text-lg font-semibold">{m.where_venues()}</h2>
				{/snippet}
				<!-- Every country at once is a list of six hundred venues nobody reads:
					 a reader picks a country first and gets its places, and the world
					 view answers the question one step earlier - where is this game
					 being played at all. -->
				{#if country === ''}
					<p class="text-sm text-muted-foreground">{m.where_countries_hint()}</p>
					<ul class="mt-3 flex flex-col divide-y divide-border/60">
						{#each countries as row (row.country)}
							<li>
								<button
									type="button"
									class="flex w-full min-w-0 items-center gap-3 py-1.5 text-left text-sm hover:underline"
									onclick={() => pick(row.country)}
								>
									<CountryFlag country={row.country} />
									<span class="flex min-w-0 flex-1 flex-col leading-tight">
										<span class="min-w-0 truncate">{row.country}</span>
										<span class="truncate text-xs text-muted-foreground">
											{m.where_country_detail({
												venues: venuesByCountry.get(row.country)?.length ?? 0,
												last: formatDate(row.lastDate)
											})}
										</span>
									</span>
									<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
										{m.where_country_events({ tournaments: row.tournaments })}
									</span>
									<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="text-sm text-muted-foreground">{m.where_venues_hint()}</p>
					<ul class="mt-3 flex flex-col divide-y divide-border/60">
						{#each places.venues as venue (venue.location)}
							{@render venueRow(venue)}
						{/each}
					</ul>
				{/if}
			</Card>
		</div>
	{/if}
</div>
