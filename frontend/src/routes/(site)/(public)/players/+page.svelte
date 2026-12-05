<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { PageProps } from './$types';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import { createCareerListQuery, facetsState } from '$lib/facets.svelte';
	import { clearFiltersAction, type FilterDescriptor } from '$lib/list-query.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.index']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	let loadError = $state(false);

	/**
	 * Never scoped, unlike the other data tables.
	 *
	 * Every number here is an aggregate over a player's whole record, and the
	 * page it opens shows that record; when the table was narrowed to the sticky
	 * set/format scope and the detail page was not, a row reading "1 tournament"
	 * opened onto a page listing twelve.
	 */
	const query = createCareerListQuery();

	/**
	 * The name, and nothing else.
	 *
	 * This table is a way in to a player's history, not a report about the
	 * field: a set or a format filter here narrows the aggregates in the row
	 * but not the career page the row opens, which is the disagreement that put
	 * the two out of step in the first place. Whoever wants the field cut by set
	 * is on /meta, where every number answers to the cut.
	 */
	const filters: FilterDescriptor[] = $derived([
		{ field: 'name', label: m.filter_name(), type: 'text' },
		/*
		 * Country and period, and deliberately not set or format.
		 *
		 * These two cut the field the ranking is measured against without
		 * changing what is being measured: "the best in Italy this season" is a
		 * question about the same career numbers over fewer events, and the
		 * career page the row opens carries the same two filters, so the two
		 * pages agree. A set or format filter would answer a different question
		 * on each page, which is why the list used to take neither.
		 */
		{
			field: 'country',
			label: m.filter_country(),
			type: 'autocomplete',
			options: facetsState.countries
		},
		/* A range of days, not the ban-to-ban periods: those are defined inside a
		   set, and this page deliberately takes no set filter. */
		{ field: 'date', label: m.filter_date(), type: 'dateRange' }
	]);

	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	/*
	 * The threshold that used to grey out a rate resting on too few matches is
	 * gone, and so is the tally it was read from: the correction does that job
	 * now, and it does it inside the number rather than beside it. A figure that
	 * has already been pulled toward the field does not also need to be dimmed.
	 */

	async function loadMore(startIndex: number, count: number): Promise<Player[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('players.players.index', {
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

{#snippet nameCell(p: Player)}
	<div class="flex min-w-0 items-center gap-2">
		<!-- The avatar sits in a slot of its own rather than hugging the name, so
			 every row's name starts at the same x whatever the avatar is. -->
		<span class="flex w-10 shrink-0 justify-center">
			<PlayerAvatar name={p.name} src={p.profileImageUrl} />
		</span>
		<!-- Wrapping rather than truncating: `truncate` would set the name on one
			 line, which makes the column's minimum width the longest name in the
			 batch and pushes the whole table into sideways scrolling. -->
		<div class="flex min-w-0 flex-col leading-tight">
			<span class="font-medium">{p.name}</span>
			{#if p.latestArchetype}
				<span class="text-xs text-muted-foreground">{p.latestArchetype}</span>
			{/if}
			<!-- The events played, where its own column does not fit: three number
				 columns and a wrapping name is more than 390px holds. -->
			<span
				class="flex items-center gap-1 text-xs text-muted-foreground tabular-nums sm:hidden"
				aria-label={m.players_column_tournaments()}
			>
				<Trophy class="size-3 shrink-0" aria-hidden="true" />
				{p.tournamentCount}
			</span>
		</div>
	</div>
{/snippet}
{#snippet tournamentsCell(p: Player)}
	<span class="tabular-nums">{p.tournamentCount}</span>
{/snippet}
{#snippet matchesCell(p: Player)}
	<span class="tabular-nums">{p.matchCount}</span>
{/snippet}
<!-- The three the ranking is read by, written the way the meta table writes the
	 same idea: the corrected figure on top, and under it the raw one with the
	 evidence behind it. A shrunk rate printed alone is a number somebody has to
	 take on trust, and this site does not ask for that anywhere else.
	 A dash, not a zero, where there is nothing behind it: a player with no match
	 has no rate, and a zero would be read as a bad one. -->
{#snippet ratingCell(p: Player)}
	{#if p.rating === null}
		<span class="text-muted-foreground">{m.players_metric_none()}</span>
	{:else}
		<div class="flex flex-col">
			<span
				class="font-medium tabular-nums {p.rating >= 55
					? 'text-success'
					: p.rating <= 45
						? 'text-destructive'
						: ''}"
			>
				{p.rating.toFixed(1)}%
			</span>
			<span class="text-sm text-muted-foreground tabular-nums">
				{m.players_rating_detail({
					raw: p.matchWinPercentage.toFixed(1),
					matches: p.matchCount
				})}
			</span>
		</div>
	{/if}
{/snippet}

{#snippet conversionCell(p: Player)}
	<!-- The lift on top, as on the meta table: it is what the column sorts by. -->
	{#if p.conversion === null || p.conversionLift === null}
		<span class="text-muted-foreground">{m.players_metric_none()}</span>
	{:else}
		<div class="flex flex-col">
			<span class="tabular-nums"
				>{m.meta_conversion_lift({ lift: p.conversionLift.toFixed(2) })}</span
			>
			<span class="text-sm text-muted-foreground tabular-nums">
				{m.players_conversion_detail({
					rate: p.conversion.toFixed(1),
					expected: (p.expectedConversion ?? 0).toFixed(1),
					made: p.cutMade,
					events: p.cutEntries
				})}
			</span>
		</div>
	{/if}
{/snippet}

{#snippet consistencyCell(p: Player)}
	{#if p.consistency === null}
		<span class="text-muted-foreground">{m.players_metric_none()}</span>
	{:else}
		<div class="flex flex-col">
			<span class="tabular-nums">{p.consistency.toFixed(1)}%</span>
			<span class="text-sm text-muted-foreground tabular-nums">
				{m.players_consistency_detail({ won: p.winningEvents, events: p.playedEvents })}
			</span>
		</div>
	{/if}
{/snippet}

{#snippet lastSeenCell(p: Player)}
	<span class="whitespace-nowrap text-muted-foreground tabular-nums">
		{formatDate(p.lastSeen)}
	</span>
{/snippet}

{#snippet viewCell(p: Player)}
	<div class="flex justify-end">
		<Button
			variant="ghost"
			size="sm"
			href={resolve('/(site)/(public)/players/[id]', { id: String(p.id) })}
		>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

{#snippet playerCard(p: Player)}
	<a
		href={resolve('/(site)/(public)/players/[id]', { id: String(p.id) })}
		class="flex flex-col gap-2 p-3.5"
	>
		<div class="flex min-w-0 items-center gap-2">
			<PlayerAvatar name={p.name} src={p.profileImageUrl} />
			<div class="flex min-w-0 flex-col leading-tight">
				<span class="truncate text-base font-semibold">{p.name}</span>
				{#if p.latestArchetype}
					<span class="truncate text-sm text-muted-foreground">{p.latestArchetype}</span>
				{/if}
				<!-- The date reads as a sentence, not as a figure: as the fourth
					 column of a four-up stat row it was a ten-character number under a
					 two-word label, and on a 390px screen both ran past their column. -->
				<span class="truncate text-xs text-muted-foreground tabular-nums">
					{m.players_column_last_seen()}: {formatDate(p.lastSeen)}
				</span>
			</div>
		</div>
		<div class="grid grid-cols-3 gap-2 border-t border-border pt-2">
			<Stat label={m.players_column_tournaments()} value={String(p.tournamentCount)} />
			<Stat label={m.players_column_matches()} value={String(p.matchCount)} />
			<!-- The corrected figure, as in the table: two views of the same list
				 showing two different numbers under the same idea is worse than
				 either of them. -->
			<Stat
				label={m.players_column_rating()}
				value={p.rating === null ? m.players_metric_none() : `${p.rating.toFixed(1)}%`}
				valueClass={p.rating === null
					? 'text-muted-foreground'
					: p.rating >= 55
						? 'text-success'
						: p.rating <= 45
							? 'text-destructive'
							: ''}
			/>
		</div>
	</a>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.players_title()} />

	<FilterBar {filters} {query} />

	<!-- Said once, under the table, because a column heading has no room for it:
		 two of these three are shrunk toward the field, and a percentage that has
		 been corrected reads exactly like one that has not. -->
	<p class="-mt-2 text-xs text-muted-foreground">{m.players_columns_hint()}</p>

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.players_column_name(), cell: nameCell, sortField: 'name' },
			{
				key: 'tournaments',
				header: m.players_column_tournaments(),
				cell: tournamentsCell,
				class: 'hidden sm:table-cell',
				sortField: 'tournamentCount'
			},
			{
				key: 'matches',
				header: m.players_column_matches(),
				cell: matchesCell,
				class: 'hidden sm:table-cell',
				sortField: 'matchCount'
			},
			{
				key: 'rating',
				header: m.players_column_rating(),
				cell: ratingCell,
				sortField: 'rating'
			},
			{
				key: 'conversion',
				header: m.players_column_conversion(),
				cell: conversionCell,
				class: 'hidden md:table-cell',
				sortField: 'conversion'
			},
			{
				key: 'consistency',
				header: m.players_column_consistency(),
				cell: consistencyCell,
				class: 'hidden lg:table-cell',
				sortField: 'consistency'
			},

			{
				key: 'lastSeen',
				header: m.players_column_last_seen(),
				cell: lastSeenCell,
				class: 'hidden md:table-cell',
				sortField: 'lastSeen'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		error={loadError}
		initial={data.players ?? undefined}
		initialKey={data.q}
		resetKey={query.param}
		card={playerCard}
		cardHeight={132}
		emptyAction={clearFilters}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
