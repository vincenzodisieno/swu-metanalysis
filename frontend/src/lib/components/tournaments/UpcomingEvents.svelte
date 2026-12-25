<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Globe from '@lucide/svelte/icons/globe';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { facetsState } from '$lib/facets.svelte';
	import { matchesSearch } from '$lib/search';
	import { formatDate, formatWeekday } from '$lib/utils';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import SearchField from '$lib/components/common/SearchField.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { encodeListQuery } from '$shared/list_query';
	import type { Registry } from '$api-registry/schema';

	/**
	 * The tournaments that have not been played yet, by weekend.
	 *
	 * The one thing the app knows before the fact, and it knows it because somebody else
	 * publishes the list: each event links back to its announcement, and from there to
	 * the page that prepares for it.
	 */
	type Week = Registry['tournaments.upcoming.index']['types']['response']['data'][number];
	type Event = Week['events'][number];

	/** The championships are announced a season ahead of the shops. */
	const WEEKS_AHEAD = 30;
	const ANY = '';

	let weeks = $state.raw<Week[] | null>(null);
	let failed = $state(false);
	let format = $state(ANY);
	/** A country's own page links here with its name in the address. */
	let country = $state(untrack(() => page.url.searchParams.get('country') ?? ANY));
	let search = $state('');

	$effect(() => {
		facetsState.load();
		api
			.request('tournaments.upcoming.index', { query: { weeks: WEEKS_AHEAD } })
			.safe()
			.then(([result, error]) => {
				failed = Boolean(error);
				weeks = error ? [] : (result.data as Week[]);
			});
	});

	const events = $derived((weeks ?? []).flatMap((week) => week.events));

	/** The countries that have something coming, busiest first. */
	const countries = $derived.by(() => {
		const counts: Record<string, number> = {};
		for (const event of events) {
			if (event.country) counts[event.country] = (counts[event.country] ?? 0) + 1;
		}
		const busiest = Object.entries(counts).sort(
			([a, many], [b, few]) => few - many || a.localeCompare(b)
		);
		// A country with nothing announced still has to be what the control reads.
		if (country !== ANY && counts[country] === undefined) busiest.push([country, 0]);
		return [
			{ value: ANY, label: m.upcoming_any_country() },
			...busiest.map(([name, count]) => ({ value: name, label: `${name} (${count})` }))
		];
	});

	const formats = $derived([
		{ id: ANY, label: m.upcoming_any_format() },
		...['Premier', 'Limited', 'Eternal'].map((name) => ({ id: name, label: name }))
	]);

	const wanted = (event: Event) =>
		(format === ANY || event.format === format) &&
		(country === ANY || event.country === country) &&
		matchesSearch(`${event.name} ${event.city} ${event.country} ${event.tier}`, search);

	const shown = $derived(
		(weeks ?? [])
			.map((week) => ({ ...week, events: week.events.filter(wanted) }))
			.filter((week) => week.events.length > 0)
	);

	const source = $derived(events[0]?.sourceUrl ?? null);

	/** Preparing reads one format's field, and starts from the decks of the event's country. */
	function prepareHref(event: Event): string {
		const filters = [{ field: 'format', operator: 'eq' as const, value: event.format }];
		if (facetsState.latestSet) {
			filters.push({ field: 'set', operator: 'eq' as const, value: facetsState.latestSet });
		}
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- written into a link and thrown away
		const params = new URLSearchParams({ q: encodeListQuery({ filters, sort: [] }) });
		if (event.country) params.set('fieldCountry', event.country);
		return `${resolve('/(site)/(public)/meta/prepare')}?${params}`;
	}
</script>

{#snippet eventRow(event: Event)}
	{@const link = event.meleeLink ?? event.infoUrl}
	<li class="flex items-center gap-3 px-3 py-2">
		<span class="flex w-10 shrink-0 flex-col items-center leading-tight tabular-nums">
			<span class="text-xs text-muted-foreground">{formatWeekday(event.date)}</span>
			<span class="font-display text-lg leading-6 font-semibold">{Number(event.date.slice(8))}</span
			>
		</span>
		<div class="flex min-w-0 flex-1 flex-col leading-tight">
			<span class="flex min-w-0 items-center gap-1.5 font-medium">
				<CountryFlag country={event.country} />
				<span class="truncate" title={event.name}>{event.city || event.name}</span>
			</span>
			<span class="truncate text-xs text-muted-foreground">
				{event.tier || event.name}
				<!-- The badge has no room on a phone, and Premier goes without saying. -->
				{#if event.format === 'Eternal'}<span class="sm:hidden">· {event.format}</span>{/if}
				{event.players ? `· ${m.upcoming_players({ players: event.players })}` : ''}
			</span>
		</div>
		<FormatBadge format={event.format} class="shrink-0 max-sm:hidden" />
		<!-- A pool opened at the table has no field to prepare against. -->
		{#if event.format !== 'Limited'}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- prepareHref resolves the route and adds its parameters -->
			<a
				href={prepareHref(event)}
				class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm font-medium hover:bg-accent"
				aria-label={m.upcoming_prepare_for({ event: event.name })}
			>
				<Crosshair class="size-4 text-primary" aria-hidden="true" />
				<span class="max-sm:hidden">{m.upcoming_prepare()}</span>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{:else}
			<FormatBadge format={event.format} class="shrink-0 sm:hidden" />
		{/if}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the announcement's own address -->
		{#if link}
			<a
				href={link}
				target="_blank"
				rel="noreferrer noopener"
				class="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
				aria-label={m.upcoming_open({ event: event.name })}
				title={m.upcoming_open({ event: event.name })}
			>
				<ExternalLink class="size-4" aria-hidden="true" />
			</a>
		{:else}
			<span class="size-9 shrink-0"></span>
		{/if}
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</li>
{/snippet}

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-center gap-2">
		<SearchField bind:value={search} placeholder={m.upcoming_find()} />
		<Segmented
			label={m.filter_format()}
			segments={formats}
			value={format}
			onchange={(id) => (format = id)}
		/>
		<Select
			label={m.filter_country()}
			icon={Globe}
			options={countries}
			value={country}
			showLabel={false}
			onchange={(name) => (country = name)}
		/>
	</div>

	{#if weeks === null}
		<Skeleton class="h-96 w-full" />
	{:else if shown.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
			{failed ? m.common_error_loading() : m.upcoming_nothing()}
		</p>
	{:else}
		{#each shown as week (week.week)}
			<section class="flex flex-col gap-2">
				<h2 class="flex items-baseline gap-2 font-display text-lg font-semibold">
					{m.upcoming_weekend({ date: formatDate(week.weekend) })}
					<span class="font-sans text-sm font-normal text-muted-foreground tabular-nums">
						{m.upcoming_count({ events: week.events.length })}
					</span>
				</h2>
				<ul
					class="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border/60 lg:grid-cols-2 [&>li]:bg-card"
				>
					{#each week.events as event (event.id)}{@render eventRow(event)}{/each}
					<!-- Fills the last cell of an odd list, which would show the grid's lines. -->
					{#if week.events.length % 2 === 1}<li
							class="hidden lg:block"
							aria-hidden="true"
						></li>{/if}
				</ul>
			</section>
		{/each}
	{/if}

	{#if source}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the listing's own address, stored with the row -->
		<a
			href={source}
			target="_blank"
			rel="noreferrer noopener"
			class="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground hover:underline"
		>
			{m.upcoming_source()}
			<ExternalLink class="size-3.5 shrink-0" aria-hidden="true" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
</div>
