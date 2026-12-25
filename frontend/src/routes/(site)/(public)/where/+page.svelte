<script lang="ts">
	import { untrack } from 'svelte';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import Globe from '@lucide/svelte/icons/globe';
	import Trophy from '@lucide/svelte/icons/trophy';
	import type { Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { DEFAULT_FORMAT, facetsState } from '$lib/facets.svelte';
	import { matchesSearch } from '$lib/search';
	import { formatCount, formatDate } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import SearchField from '$lib/components/common/SearchField.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { encodeListQuery, type ListFilter } from '$shared/list_query';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Places = Registry['tournaments.tournaments.places']['types']['response']['data'];
	type Country = Places['countries'][number];
	type Venue = Places['venues'][number];

	let { data }: PageProps = $props();

	const server = untrack(() => data);
	let places = $state.raw<Places | null>(server.places);
	let country = $state(server.country);
	let loadError = $state(false);

	/** The server answered for the address it was given; see the load. */
	let seeded = server.places !== null;

	$effect(() => {
		const asked = country;
		facetsState.load();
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
			loadError = Boolean(error);
			if (!error) places = result.data;
		});
	});

	/** The country is the address: "where do they play in Italy" is worth linking to. */
	function pick(next: string) {
		country = next;
		search = '';
		showAll = false;
		const url = new URL(page.url);
		if (next === '') url.searchParams.delete('country');
		else url.searchParams.set('country', next);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with one search param changed
		goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}

	const countries = $derived(places?.countries ?? []);
	const selected = $derived(countries.find((row) => row.country === country) ?? null);
	const options = $derived([
		{ value: '', label: m.where_all_countries() },
		...countries.map((row) => ({ value: row.country, label: row.country }))
	]);
	const busiest = $derived(Math.max(...countries.map((row) => row.tournaments), 1));

	let search = $state('');
	let showAll = $state(false);
	const ROWS = 15;

	/**
	 * One row per shop. The archive writes the same place as "AliAndy Fumetti Verona" one
	 * week and "AliAndy Fumetti, Verona" the next, but the organiser is the same account;
	 * the rows arrive busiest first, so the spelling kept is the one used most.
	 */
	const allVenues = $derived.by(() => {
		const byShop: Record<string, Venue> = {};
		for (const venue of places?.venues ?? []) {
			const shop = `${venue.country}|${venue.organizerId ?? venue.location}`;
			const known = byShop[shop];
			if (!known) {
				byShop[shop] = venue;
				continue;
			}
			byShop[shop] = {
				...known,
				tournaments: known.tournaments + venue.tournaments,
				players: known.players + venue.players,
				lastDate: latestOf(known.lastDate, venue.lastDate)
			};
		}
		return Object.values(byShop).sort(
			(a, b) => b.tournaments - a.tournaments || b.players - a.players
		);
	});

	const latestOf = (a: string | null, b: string | null) => ((a ?? '') > (b ?? '') ? a : b);

	const venuesOf = $derived.by(() => {
		const counts: Record<string, number> = {};
		for (const venue of allVenues) {
			counts[venue.country] = (counts[venue.country] ?? 0) + 1;
		}
		return counts;
	});
	const venues = $derived(
		allVenues.filter(
			(venue) =>
				(country === '' || venue.country === country) &&
				matchesSearch(`${venue.location} ${venue.organizer ?? ''}`, search)
		)
	);
	const shownVenues = $derived(showAll || search ? venues : venues.slice(0, ROWS));

	/** The current format and set, with or without the country on top. */
	function scopeParam(extra: ListFilter[] = []): string {
		const filters: ListFilter[] = [{ field: 'format', operator: 'eq', value: DEFAULT_FORMAT }];
		if (facetsState.latestSet) {
			filters.push({ field: 'set', operator: 'eq', value: facetsState.latestSet });
		}
		return encodeListQuery({ filters: [...filters, ...extra], sort: [] });
	}

	/** What to do with a country once found: the reasons somebody looked it up. */
	const links = $derived.by(() => {
		if (country === '') return [];
		const here: ListFilter = { field: 'country', operator: 'eq', value: country };
		const played = encodeListQuery({ filters: [here], sort: [] });
		return [
			link(resolve('/(site)/(public)/tournaments'), { q: played }, m.where_link_played(), Trophy),
			link(
				resolve('/(site)/(public)/tournaments'),
				{ view: 'upcoming', country },
				m.where_link_upcoming({ events: places?.upcoming.length ?? 0 }),
				CalendarClock
			),
			link(
				resolve('/(site)/(public)/meta/compare'),
				{ qa: scopeParam(), qb: scopeParam([here]) },
				m.where_link_compare(),
				ArrowLeftRight
			),
			link(
				resolve('/(site)/(public)/meta/prepare'),
				{ q: scopeParam(), fieldCountry: country },
				m.where_link_prepare(),
				Crosshair
			)
		];
	});

	const link = (route: string, params: Record<string, string>, label: string, icon: Component) => ({
		href: `${route}?${new URLSearchParams(params)}`,
		label,
		icon
	});

	/** "Shop, town, country": the country is already the page. */
	function placeOf(venue: Venue): string {
		const parts = venue.location.split(',').map((part) => part.trim());
		if (parts.length > 1 && parts.at(-1) === venue.country) parts.pop();
		return parts.join(' · ');
	}
</script>

{#snippet figure(label: string, value: string)}
	<div class="flex min-w-0 flex-col">
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-2xl leading-7 font-semibold tabular-nums">{value}</dd>
	</div>
{/snippet}

{#snippet countryRow(row: Country)}
	<li>
		<button
			type="button"
			class="flex w-full items-center gap-3 px-3 py-2 text-left tabular-nums hover:bg-accent/40"
			onclick={() => pick(row.country)}
		>
			<CountryFlag country={row.country} />
			<span class="min-w-0 flex-1 truncate font-medium sm:w-48 sm:flex-none">{row.country}</span>
			<span class="hidden h-2 flex-1 rounded-full bg-muted sm:block" aria-hidden="true">
				<span
					class="block h-full rounded-full bg-primary"
					style="width: {(row.tournaments / busiest) * 100}%"
				></span>
			</span>
			<span class="w-14 shrink-0 text-right font-medium">{formatCount(row.tournaments)}</span>
			<span class="w-16 shrink-0 text-right text-muted-foreground">{formatCount(row.players)}</span>
			<span class="hidden w-14 shrink-0 text-right text-muted-foreground md:block">
				{venuesOf[row.country] ?? 0}
			</span>
			<span class="hidden w-24 shrink-0 text-right text-sm text-muted-foreground sm:block">
				{formatDate(row.lastDate)}
			</span>
		</button>
	</li>
{/snippet}

{#snippet venueRow(venue: Venue)}
	<li class="flex items-center gap-3 px-3 py-2 tabular-nums">
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			<span class="truncate font-medium" title={venue.location}>{placeOf(venue)}</span>
			{#if venue.organizerId !== null && venue.organizer}
				<a
					href={resolve('/(site)/(public)/organizers/[id]', { id: String(venue.organizerId) })}
					class="self-start truncate text-xs text-muted-foreground hover:underline"
				>
					{venue.organizer}
				</a>
			{/if}
		</span>
		<span class="w-14 shrink-0 text-right font-medium">{venue.tournaments}</span>
		<span class="w-16 shrink-0 text-right text-muted-foreground">{formatCount(venue.players)}</span>
		<span class="hidden w-24 shrink-0 text-right text-sm text-muted-foreground sm:block">
			{formatDate(venue.lastDate)}
		</span>
	</li>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle title={m.where_title()}>
		{#snippet actions()}
			<Select
				label={m.filter_country()}
				icon={Globe}
				{options}
				value={country}
				showLabel={false}
				onchange={pick}
			/>
		{/snippet}
	</PageTitle>

	{#if loadError}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-destructive">
			{m.common_error_loading()}
		</p>
	{:else if places === null}
		<Skeleton class="h-96 w-full" />
	{:else if countries.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
			{m.where_empty()}
		</p>
	{:else if country === ''}
		<div class="overflow-hidden rounded-lg border border-border bg-card">
			<div
				class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
			>
				<span class="min-w-0 flex-1">{m.filter_country()}</span>
				<span class="w-14 shrink-0 text-right">{m.where_stat_tournaments()}</span>
				<span class="w-16 shrink-0 text-right">{m.where_column_players()}</span>
				<span class="hidden w-14 shrink-0 text-right md:block">{m.where_stat_venues()}</span>
				<span class="hidden w-24 shrink-0 text-right sm:block">{m.where_stat_last()}</span>
			</div>
			<ul class="divide-y divide-border/60">
				{#each countries as row (row.country)}{@render countryRow(row)}{/each}
			</ul>
		</div>
	{:else}
		{#if selected}
			<div class="flex flex-wrap items-center gap-x-10 gap-y-3">
				<CountryFlag country={selected.country} class="h-8 w-11" />
				<dl class="flex flex-wrap gap-x-10 gap-y-3">
					{@render figure(m.where_stat_tournaments(), formatCount(selected.tournaments))}
					{@render figure(m.where_stat_players(), formatCount(selected.players))}
					{@render figure(m.where_stat_venues(), String(venuesOf[selected.country] ?? 0))}
					{@render figure(m.where_stat_last(), formatDate(selected.lastDate))}
				</dl>
			</div>
		{/if}

		<div class="flex flex-wrap gap-2">
			{#each links as { href, label, icon: Icon } (label)}
				<Button variant="outline" size="sm" {href}>
					{#snippet leadingIcon()}<Icon class="size-4" aria-hidden="true" />{/snippet}
					{label}
				</Button>
			{/each}
		</div>

		<section class="flex flex-col gap-2">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="font-display text-lg font-semibold">{m.where_venues()}</h2>
				{#if (venuesOf[country] ?? 0) > ROWS}
					<SearchField bind:value={search} placeholder={m.where_find()} />
				{/if}
			</div>
			<div class="overflow-hidden rounded-lg border border-border bg-card">
				<div
					class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
				>
					<span class="min-w-0 flex-1">{m.where_column_venue()}</span>
					<span class="w-14 shrink-0 text-right">{m.where_stat_tournaments()}</span>
					<span class="w-16 shrink-0 text-right">{m.where_column_players()}</span>
					<span class="hidden w-24 shrink-0 text-right sm:block">{m.where_stat_last()}</span>
				</div>
				<ul class="divide-y divide-border/60">
					{#each shownVenues as venue (`${venue.organizerId}|${venue.location}`)}
						{@render venueRow(venue)}
					{:else}
						<li class="px-3 py-8 text-muted-foreground">{m.common_no_results()}</li>
					{/each}
				</ul>
			</div>
			{#if shownVenues.length < venues.length}
				<div>
					<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
						{m.where_show_all({ count: venues.length })}
					</Button>
				</div>
			{/if}
		</section>
	{/if}
</div>
