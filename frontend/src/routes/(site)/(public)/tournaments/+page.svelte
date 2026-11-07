<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import Button from '$lib/components/common/Button.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';
	import UpcomingCalendar from '$lib/components/meta/UpcomingCalendar.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { tournamentFilters, createScopedListQuery } from '$lib/facets.svelte';
	import { clearFiltersAction } from '$lib/list-query.svelte';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	let loadError = $state(false);

	$effect(() => {
		cardArtState.load();
	});

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false. The table is
	// held back until it turns true, so it never fetches the unfiltered archive
	// first and replaces it a moment later.
	/** Wherever an archetype is named, it is a way into the page that ranks it. */
	function archetypeHref(deck: { leader: string; base: string }): string {
		return archetypePath(deck.leader, deck.base);
	}

	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(tournamentFilters(query));
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	async function loadMore(startIndex: number, count: number): Promise<Tournament[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('tournaments.tournaments.index', {
				query: {
					page,
					perPage: count,
					q: query.param
				}
			})
			.safe();
		if (error) {
			loadError = true;
			return [];
		}
		loadError = false;
		return result.data;
	}
</script>

{#snippet dateCell(t: Tournament)}
	{formatDate(t.date)}
{/snippet}
{#snippet typeCell(t: Tournament)}
	{t.type}
{/snippet}
{#snippet formatCell(t: Tournament)}
	<FormatBadge format={t.format} />
{/snippet}
{#snippet countryCell(t: Tournament)}
	<span class="flex min-w-0 items-center gap-1.5">
		<CountryFlag country={t.country} />
		<span class="truncate" title={t.country}>{t.country}</span>
	</span>
{/snippet}
{#snippet playersCell(t: Tournament)}
	{t.players}
{/snippet}
{#snippet missingCell(t: Tournament)}
	<!-- Limited has no decklists to be missing: the deck is built from the pool at
		 the table, so melee has nothing to publish and the count reads
		 players/players at every event - a whole column of warnings about
		 something nobody can go and fix. -->
	{#if t.format === 'Limited'}
		<span class="text-muted-foreground">—</span>
	{:else}
		<!-- Missing decklists are the one number here that asks for action, so it is
			 the one that gets a colour when it is not zero. -->
		<span class="tabular-nums {t.missingDecks === 0 ? 'text-muted-foreground' : 'text-warning'}">
			{t.missingDecks}/{t.players}
		</span>
	{/if}
{/snippet}
{#snippet setCell(t: Tournament)}
	<code class="text-xs">{t.set}</code>
{/snippet}
{#snippet viewCell(t: Tournament)}
	<div class="flex justify-end">
		<Button
			variant="ghost"
			size="sm"
			href={resolve('/(site)/(public)/tournaments/[id]', { id: String(t.id) })}
		>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<!-- The whole row on a phone, including the two columns the table drops at this
	 width - the set and the missing decklists. They fit here because the card is
	 read down rather than across.

	 A size up from the table's own type, not a size down: a phone is where this
	 list is actually read, and the 12px caption a data table can carry under a
	 heading is not a line anyone reads standing up between rounds. -->
<!-- Empty where the standings were never imported, rather than a dash that reads
	 as "nobody won": the two are different states and only one of them is about
	 the tournament. An event still being played says so instead: whoever leads
	 the round in progress has won nothing. -->
<!-- Two destinations in one cell, because it names two things: the player who
	 won and the deck they won with. Reading a result is usually the start of
	 looking one of them up. -->
{#snippet winnerCell(t: Tournament)}
	{#if !t.finished}
		<InProgress class="text-sm" />
	{:else if t.winner}
		{@const winner = t.winner}
		<div class="flex min-w-0 items-center gap-2">
			<CardImage name={winner.leader} type="Leader" class="h-8 w-12 shrink-0 bg-muted" />
			<div class="flex min-w-0 flex-col leading-tight">
				<a
					class="truncate hover:underline"
					title={winner.playerName}
					href={resolve('/(site)/(public)/players/[id]', { id: String(winner.playerId) })}
				>
					{winner.playerName}
				</a>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypeHref resolves the route and appends the pair -->
				<a
					class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground hover:underline"
					title="{winner.leader} - {winner.base}"
					href={archetypeHref(winner)}
				>
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(winner.aspect)}"></span>
					<span class="truncate">{winner.leader}</span>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		</div>
	{/if}
{/snippet}

{#snippet tournamentCard(t: Tournament)}
	<a
		href={resolve('/(site)/(public)/tournaments/[id]', { id: String(t.id) })}
		class="flex flex-col gap-2 p-3.5"
	>
		<div class="flex items-start justify-between gap-3">
			<div class="flex min-w-0 flex-col gap-1">
				<span class="truncate text-base font-semibold">{t.type}</span>
				<span class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
					<CountryFlag country={t.country} />
					<span class="truncate">{t.country}</span>
					<span class="tabular-nums">{formatDate(t.date)}</span>
				</span>
			</div>
			<FormatBadge format={t.format} />
		</div>
		{#if !t.finished}
			<InProgress class="text-sm" />
		{:else if t.winner}
			<div class="flex min-w-0 items-center gap-2">
				<CardImage name={t.winner.leader} type="Leader" class="h-9 w-13 shrink-0 bg-muted" />
				<div class="flex min-w-0 flex-col leading-tight">
					<span class="truncate text-sm font-medium">{t.winner.playerName}</span>
					<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
						<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(t.winner.aspect)}"></span>
						<span class="truncate">{t.winner.leader}</span>
					</span>
				</div>
			</div>
		{/if}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
			<span class="tabular-nums">
				{m.tournaments_column_players()}
				<span class="text-foreground">{t.players}</span>
			</span>
			{#if t.format !== 'Limited'}
				<span class="tabular-nums">
					{m.tournaments_column_missing()}
					<span class={t.missingDecks === 0 ? 'text-foreground' : 'text-warning'}>
						{t.missingDecks}/{t.players}
					</span>
				</span>
			{/if}
			<code class="text-xs">{t.set}</code>
		</div>
	</a>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.tournaments_title()} />

	<FilterBar {filters} {query} />

	<!-- Before the archive rather than after it: on a Tuesday the question is what
		 is on this weekend, and the list below can only answer what already
		 happened. -->
	<UpcomingCalendar q={query.param} />

	<!-- Which weekends are short, and by how much. On the meta pages the coverage
		 is a caveat under the numbers; here the list *is* the events, so the gaps
		 in it are the subject rather than a footnote. -->
	<!-- Open: here the breakdown is the subject, not the caveat. -->
	<CoverageNote q={query.param} weeks collapsible={false} />

	<!-- The first page comes from the server load, so the rows are in the document
		 rather than fetched after it. Until the reader's own scope is known the
		 list is still the server's answer, so `resetKey` stands in with the key it
		 was fetched under: without that the table resets once on mount and throws
		 those rows away. -->
	<InfiniteTable
		columns={[
			{ key: 'date', header: m.tournaments_column_date(), cell: dateCell, sortField: 'date' },
			{ key: 'type', header: m.tournaments_column_type(), cell: typeCell, sortField: 'type' },
			{
				key: 'format',
				header: m.tournaments_column_format(),
				cell: formatCell,
				sortField: 'format'
			},
			{
				key: 'country',
				header: m.tournaments_column_country(),
				cell: countryCell,
				sortField: 'country'
			},
			{
				key: 'players',
				header: m.tournaments_column_players(),
				cell: playersCell,
				sortField: 'players'
			},
			{
				key: 'winner',
				header: m.tournaments_column_winner(),
				cell: winnerCell,
				class: 'hidden sm:table-cell'
			},
			{
				key: 'missing',
				header: m.tournaments_column_missing(),
				cell: missingCell,
				class: 'hidden md:table-cell'
			},
			{
				key: 'set',
				header: m.tournaments_column_set(),
				cell: setCell,
				class: 'hidden lg:table-cell',
				sortField: 'set'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		error={loadError}
		initial={data.tournaments ?? undefined}
		initialKey={data.q}
		resetKey={ready ? query.param : data.q}
		card={tournamentCard}
		cardHeight={112}
		emptyAction={clearFilters}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
