<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { cardArtState } from '$lib/cards.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import ShareShift from '$lib/components/meta/ShareShift.svelte';
	import { deckFilters, facetsState, DEFAULT_FORMAT } from '$lib/facets.svelte';
	import {
		createListQuery,
		type FilterDescriptor,
		type ListQueryState,
		type PeriodOption
	} from '$lib/list-query.svelte';
	import { formatCount } from '$lib/utils';
	import {
		PLACEMENT_FIELD,
		decodeListQuery,
		encodeListQuery,
		type ListFilter
	} from '$shared/list_query';
	import {
		DEFAULT_META_DIMENSION,
		isMetaDimension,
		META_DIMENSIONS,
		type MetaDimension
	} from '$shared/meta';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.compare']['types']['response']['data'];
	type Preset = { label: string; left: ListFilter[]; right: ListFilter[] };

	/**
	 * Two scopes, and the gap between them.
	 *
	 * What a ban did, whether a set landed, whether Europe plays the same game as America:
	 * none of it can be asked of a single slice of the archive. Both sides are ordinary
	 * scopes with an ordinary filter bar.
	 */
	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	const left = createListQuery(decodeListQuery(page.url.searchParams.get('qa')));
	const right = createListQuery(decodeListQuery(page.url.searchParams.get('qb')));

	const leftFilters = $derived(deckFilters(left));
	const rightFilters = $derived(deckFilters(right));

	const dimension = $derived.by(() => {
		const value = page.url.searchParams.get('dimension') ?? '';
		return isMetaDimension(value) ? value : DEFAULT_META_DIMENSION;
	});

	const DIMENSION_LABELS: Record<MetaDimension, () => string> = {
		leaderBase: m.meta_axis_leader_base,
		leader: m.meta_axis_leader,
		base: m.meta_axis_base,
		aspect: m.meta_axis_aspect,
		leaderAspects: m.meta_axis_leader_aspects,
		set: m.meta_axis_set
	};

	const dimensions = META_DIMENSIONS.map((id) => ({ value: id, label: DIMENSION_LABELS[id]() }));

	function setParam(name: string, value: string | null) {
		const url = new URL(window.location.href);
		if (value === null || value === '') url.searchParams.delete(name);
		else url.searchParams.set(name, value);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with one search param changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	/** A comparison with nothing in it is a form: without a link the first preset answers. */
	$effect(() => {
		facetsState.load();
		if (!facetsState.ready) return;
		if (left.filters.length > 0 || right.filters.length > 0) return;
		untrack(() => {
			if (presets[0]) ask(presets[0]);
		});
	});

	/* Both scopes ride in the address, so a comparison is a link. */
	$effect(() => {
		const qa = left.param;
		if (qa !== (page.url.searchParams.get('qa') ?? '')) setParam('qa', qa);
	});

	$effect(() => {
		const qb = right.param;
		if (qb !== (page.url.searchParams.get('qb') ?? '')) setParam('qb', qb);
	});

	$effect(() => {
		const q = left.param;
		const qb = right.param;
		const axis = dimension;
		cardArtState.load();
		if (left.filters.length === 0 && right.filters.length === 0) return;

		untrack(async () => {
			loading = true;
			const [result, error] = await api
				.request('meta.meta.compare', { query: { q, qb, dimension: axis } })
				.safe();
			loading = false;
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;
		});
	});

	const SORTS = [
		{ value: 'relevance', label: m.compare_sort_relevance() },
		{ value: 'win', label: m.compare_sort_win() }
	];
	let sort = $state('relevance');

	const decks = $derived.by(() => {
		const rows = (report?.decks ?? []).map((row) => ({
			leader: row.leader,
			base: row.base,
			aspect: row.aspect,
			before: row.left?.relevance ?? null,
			after: row.right?.relevance ?? null,
			delta: row.deltaRelevance,
			winBefore: row.left?.winPercentage ?? null,
			winAfter: row.right?.winPercentage ?? null,
			deltaWin: row.deltaWin
		}));
		if (sort === 'relevance') return rows;
		// Only decks with a record on both sides have a win rate that moved.
		return rows
			.filter((row) => row.deltaWin !== null)
			.sort((a, b) => Math.abs(b.deltaWin ?? 0) - Math.abs(a.deltaWin ?? 0));
	});

	/**
	 * The comparisons people come for, one tap each: filling two filter bars by hand to
	 * ask "what did the ban do" is work the page can do.
	 */
	const presets = $derived.by(() => {
		const format = DEFAULT_FORMAT;
		const [previous, latest] = facetsState.setsFor(format).slice(-2);
		if (!latest) return [];

		const scope = (set: string): ListFilter[] => [
			{ field: 'format', operator: 'eq', value: format },
			{ field: 'set', operator: 'eq', value: set }
		];
		const within = (set: string, period: PeriodOption): ListFilter[] => [
			...scope(set),
			period.open
				? { field: 'date', operator: 'gte', value: period.from }
				: { field: 'date', operator: 'between', value: [period.from, period.to] }
		];
		const [closed, current] = facetsState.periodsFor(format, latest.value).slice(-2);

		const all: Preset[] = [];
		if (closed && current) {
			all.push({
				label: m.compare_preset_ban(),
				left: within(latest.value, closed),
				right: within(latest.value, current)
			});
		}
		if (previous) {
			all.push({
				label: m.compare_preset_sets({ before: previous.label, after: latest.label }),
				left: scope(previous.value),
				right: scope(latest.value)
			});
		}
		all.push({
			label: m.compare_preset_top8(),
			left: scope(latest.value),
			right: [...scope(latest.value), { field: PLACEMENT_FIELD, operator: 'eq', value: '8' }]
		});
		return all;
	});

	function ask(preset: Preset) {
		left.replace({ filters: preset.left, sort: [] });
		right.replace({ filters: preset.right, sort: [] });
	}

	const isAsked = (preset: Preset) =>
		left.param === encodeListQuery({ filters: preset.left, sort: [] }) &&
		right.param === encodeListQuery({ filters: preset.right, sort: [] });

	function swap() {
		const qa = left.param;
		const qb = right.param;

		const url = new URL(window.location.href);
		url.searchParams.set('qa', qb);
		url.searchParams.set('qb', qa);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with two search params changed
		goto(url, { keepFocus: true, noScroll: true });
		left.replace(decodeListQuery(qb));
		right.replace(decodeListQuery(qa));
	}
</script>

{#snippet side(title: string, filters: FilterDescriptor[], query: ListQueryState, entries?: number)}
	<section class="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card p-3">
		<h2 class="flex items-baseline justify-between gap-2 font-display text-lg font-semibold">
			{title}
			<span class="font-sans text-sm font-normal text-muted-foreground tabular-nums">
				{entries === undefined ? '' : m.compare_entries({ entries: formatCount(entries) })}
			</span>
		</h2>
		<FilterBar {filters} {query} inline />
	</section>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.compare_title()}
		help={[
			{ label: m.compare_gap(), note: m.compare_hint() },
			{ label: m.meta_relevance(), note: m.meta_help_relevance(), topic: 'relevance' }
		]}
	/>

	<div class="flex flex-wrap gap-2">
		{#each presets as preset (preset.label)}
			<button
				type="button"
				aria-pressed={isAsked(preset)}
				class="inline-flex h-10 items-center rounded-md border px-3 text-sm font-medium transition-colors sm:h-9 {isAsked(
					preset
				)
					? 'border-primary/60 bg-secondary text-secondary-foreground'
					: 'border-border bg-card text-muted-foreground hover:text-foreground'}"
				onclick={() => ask(preset)}
			>
				{preset.label}
			</button>
		{/each}
	</div>

	<div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
		{@render side(m.compare_left(), leftFilters, left, report?.leftEntries)}
		<button
			type="button"
			class="flex size-10 items-center justify-center self-center justify-self-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground"
			aria-label={m.compare_swap()}
			title={m.compare_swap()}
			onclick={swap}
		>
			<ArrowLeftRight class="size-4 max-lg:rotate-90" aria-hidden="true" />
		</button>
		{@render side(m.compare_right(), rightFilters, right, report?.rightEntries)}
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<Select
			label={m.meta_axis_label()}
			options={dimensions}
			value={dimension}
			onchange={(id) => setParam('dimension', id === DEFAULT_META_DIMENSION ? null : id)}
		/>
		<Select
			label={m.common_sort_by()}
			options={SORTS}
			value={sort}
			onchange={(id) => (sort = id)}
		/>
	</div>

	{#if loadError}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-destructive">
			{m.common_error_loading()}
		</p>
	{:else if report === null}
		<Skeleton class="h-96 w-full" />
	{:else}
		<div class="transition-opacity {loading ? 'opacity-60' : ''}">
			<ShareShift {decks} beforeLabel={m.compare_left()} afterLabel={m.compare_right()} />
		</div>
	{/if}
</div>
