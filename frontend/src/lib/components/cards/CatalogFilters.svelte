<script lang="ts">
	import { untrack } from 'svelte';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import { m } from '$lib/paraglide/messages';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { aspectDot } from '$lib/aspects';
	import {
		CARD_ARENAS,
		CARD_ASPECTS,
		CARD_RARITIES,
		CARD_TYPES,
		CARD_SEARCH_MAX
	} from '$shared/catalog';
	import type { FilterOperator, FilterValue, ListQuery } from '$shared/list_query';
	import {
		VERSIONS,
		arenaLabels,
		aspectLabels,
		facetsState,
		rarityLabels,
		searchFacet,
		typeLabels,
		versionLabels,
		type FacetValue
	} from '$lib/catalog.svelte';

	/**
	 * `locked` are the fields a facet page has already decided - the trait in
	 * `/cards/traits/Mandalorian` - which the panel neither shows nor clears.
	 */
	let {
		query = $bindable(),
		search = $bindable(),
		locked = []
	}: { query: ListQuery; search: string; locked?: string[] } = $props();

	let open = $state(false);

	$effect(() => {
		void facetsState.load();
	});

	const valueOf = (field: string): FilterValue | undefined =>
		query.filters.find((filter) => filter.field === field)?.value;

	const listOf = (field: string): string[] => {
		const value = valueOf(field);
		return value === undefined ? [] : (Array.isArray(value) ? value : [value]).map(String);
	};

	function put(field: string, operator: FilterOperator, value: FilterValue | null) {
		const empty = value === null || value === '' || (Array.isArray(value) && value.length === 0);
		const rest = query.filters.filter((filter) => filter.field !== field);
		query = { ...query, filters: empty ? rest : [...rest, { field, operator, value }] };
	}

	function toggle(field: string, value: string) {
		const current = listOf(field);
		put(
			field,
			'in',
			current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]
		);
	}

	/*
	 * Aspects live under one of two fields, and the toggle moves the selection
	 * between them: "has these" and "exactly these" are two questions about the
	 * same chips, and making somebody pick the aspects again to change which
	 * question they are asking would be the panel getting in the way.
	 */
	const exact = $derived(valueOf('aspectsExact') !== undefined);
	const aspectField = $derived(exact ? 'aspectsExact' : 'aspects');
	const noAspect = $derived(valueOf('noAspect') === true);

	function toggleAspect(aspect: string) {
		if (noAspect) put('noAspect', 'eq', null);
		toggle(aspectField, aspect);
	}

	function setExact(on: boolean) {
		const chosen = listOf(aspectField);
		const rest = query.filters.filter(
			(filter) => filter.field !== 'aspects' && filter.field !== 'aspectsExact'
		);
		query = {
			...query,
			filters:
				chosen.length === 0 && !on
					? rest
					: [...rest, { field: on ? 'aspectsExact' : 'aspects', operator: 'in', value: chosen }]
		};
	}

	function setNoAspect(on: boolean) {
		const rest = query.filters.filter(
			(filter) => !['aspects', 'aspectsExact', 'noAspect'].includes(filter.field)
		);
		query = {
			...query,
			filters: on ? [...rest, { field: 'noAspect', operator: 'eq', value: true }] : rest
		};
	}

	/** A range is two boxes and one filter: between, or a bound on either side. */
	function bounds(field: string): [string, string] {
		const filter = query.filters.find((entry) => entry.field === field);
		if (!filter) return ['', ''];
		if (filter.operator === 'between' && Array.isArray(filter.value)) {
			return [String(filter.value[0]), String(filter.value[1])];
		}
		if (filter.operator === 'gte') return [String(filter.value), ''];
		if (filter.operator === 'lte') return ['', String(filter.value)];
		if (filter.operator === 'eq') return [String(filter.value), String(filter.value)];
		return ['', ''];
	}

	function setBound(field: string, side: 0 | 1, raw: string) {
		const next = bounds(field);
		next[side] = raw.trim();
		const [low, high] = next.map((entry) => (entry === '' ? null : Number(entry)));
		const valid = (value: number | null) => value === null || Number.isFinite(value);
		if (!valid(low) || !valid(high)) return;

		if (low !== null && high !== null) {
			put(field, 'between', [Math.min(low, high), Math.max(low, high)]);
		} else if (low !== null) put(field, 'gte', low);
		else if (high !== null) put(field, 'lte', high);
		else put(field, 'between', null);
	}

	const RANGES = $derived([
		{ field: 'cost', label: m.catalog_cost() },
		{ field: 'power', label: m.catalog_power() },
		{ field: 'hp', label: m.catalog_hp() },
		{ field: 'upgradePower', label: m.catalog_upgrade_power() },
		{ field: 'upgradeHp', label: m.catalog_upgrade_hp() }
	]);

	const SORTS = $derived([
		{ field: '', label: m.catalog_sort_set() },
		{ field: 'name', label: m.catalog_sort_name() },
		{ field: 'cost', label: m.catalog_sort_cost() },
		{ field: 'power', label: m.catalog_sort_power() },
		{ field: 'hp', label: m.catalog_sort_hp() }
	]);
	const sortField = $derived(query.sort[0]?.field ?? '');

	function setSort(field: string) {
		query = { ...query, sort: field ? [{ field, direction: 'asc' }] : [] };
	}

	/** The selected values of a facet, as the options the picker draws. */
	function chosen(field: string, facet: 'traits' | 'keywords' | 'artists'): FacetValue[] {
		const options = facetsState.current?.[facet] ?? [];
		return listOf(field).map(
			(value) =>
				options.find((option) => option.value === value) ?? { value, label: value, count: 0 }
		);
	}

	/** Everything on, apart from what the facet page fixed and the order. */
	const applied = $derived(
		query.filters.filter((filter) => !locked.includes(filter.field) && filter.field !== 'set')
			.length
	);

	function clearAll() {
		query = {
			...query,
			filters: query.filters.filter(
				(filter) => locked.includes(filter.field) || filter.field === 'set'
			)
		};
	}

	/*
	 * The box writes to `search` a moment after the typing stops, not on every
	 * key: each change is a new list from the first page, and six requests for
	 * "vader" are five nobody reads.
	 */
	let typed = $state(search);
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		// Kept in step when the search is changed from outside - a link, Back -
		// and only then: tracking `typed` too would undo every key as it is typed.
		const outside = search;
		untrack(() => {
			if (outside !== typed.trim()) typed = outside;
		});
	});

	function onType(value: string) {
		typed = value;
		clearTimeout(timer);
		timer = setTimeout(() => (search = value.trim()), 300);
	}

	const chip = (on: boolean) =>
		`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
			on
				? 'border-primary bg-primary/10 text-primary'
				: 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
		}`;
</script>

{#snippet chips(field: string, values: readonly string[], labels: Record<string, string>)}
	<div class="flex flex-wrap gap-1.5">
		{#each values as value (value)}
			<button
				type="button"
				class={chip(listOf(field).includes(value))}
				aria-pressed={listOf(field).includes(value)}
				onclick={() => toggle(field, value)}
			>
				{labels[value] ?? value}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet group(label: string)}
	<span class="text-xs font-semibold text-muted-foreground">{label}</span>
{/snippet}

<div class="flex flex-col gap-3">
	<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
		<label class="relative block w-full sm:max-w-md">
			<span class="sr-only">{m.catalog_search_label()}</span>
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				aria-hidden="true"
			/>
			<input
				type="search"
				value={typed}
				maxlength={CARD_SEARCH_MAX}
				placeholder={m.catalog_search_placeholder()}
				oninput={(event) => onType(event.currentTarget.value)}
				class="h-9 w-full rounded-md border border-input bg-background pr-8 pl-8 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			/>
			{#if typed}
				<button
					type="button"
					class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
					aria-label={m.catalog_search_clear()}
					onclick={() => {
						clearTimeout(timer);
						typed = '';
						search = '';
					}}
				>
					<X class="size-3.5" aria-hidden="true" />
				</button>
			{/if}
		</label>

		<div class="flex items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				aria-expanded={open}
				aria-controls="catalog-filter-panel"
				onclick={() => (open = !open)}
			>
				{#snippet leadingIcon()}
					<SlidersHorizontal class="size-4" aria-hidden="true" />
				{/snippet}
				{applied > 0 ? m.catalog_filters_count({ count: applied }) : m.catalog_filters()}
			</Button>
			{#if applied > 0}
				<button type="button" class="text-xs text-primary hover:underline" onclick={clearAll}>
					{m.catalog_filters_clear()}
				</button>
			{/if}
		</div>
	</div>

	{#if open}
		<!-- One column on a phone and the groups flow into two and three wider up:
			 a filter panel that is a page of its own on a phone is the thing this
			 was designed against. -->
		<div
			id="catalog-filter-panel"
			class="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-3"
		>
			{#if !locked.includes('type')}
				<div class="flex flex-col gap-1.5">
					{@render group(m.catalog_type())}
					{@render chips('type', CARD_TYPES, typeLabels())}
				</div>
			{/if}

			<div class="flex flex-col gap-1.5">
				{@render group(m.catalog_aspects())}
				<div class="flex flex-wrap gap-1.5">
					{#each CARD_ASPECTS as aspect (aspect)}
						{@const on = listOf(aspectField).includes(aspect)}
						<button
							type="button"
							class={chip(on)}
							aria-pressed={on}
							onclick={() => toggleAspect(aspect)}
						>
							<span class="size-2 rounded-full {aspectDot(aspect)}" aria-hidden="true"></span>
							{aspectLabels()[aspect]}
						</button>
					{/each}
				</div>
				<div class="flex flex-wrap gap-1.5">
					<button
						type="button"
						class={chip(exact)}
						aria-pressed={exact}
						disabled={noAspect}
						onclick={() => setExact(!exact)}
					>
						{m.catalog_aspects_exact()}
					</button>
					<button
						type="button"
						class={chip(noAspect)}
						aria-pressed={noAspect}
						onclick={() => setNoAspect(!noAspect)}
					>
						{m.catalog_no_aspect()}
					</button>
				</div>
			</div>

			<div class="flex flex-col gap-1.5">
				{@render group(m.catalog_arenas())}
				{@render chips('arenas', CARD_ARENAS, arenaLabels())}
				{@render group(m.catalog_rarity())}
				{@render chips('rarity', CARD_RARITIES, rarityLabels())}
			</div>

			<div class="flex flex-col gap-1.5">
				{@render group(m.catalog_version())}
				{@render chips('version', VERSIONS, versionLabels())}
				<div>
					<button
						type="button"
						class={chip(valueOf('unique') === true)}
						aria-pressed={valueOf('unique') === true}
						onclick={() => put('unique', 'eq', valueOf('unique') === true ? null : true)}
					>
						{m.catalog_unique()}
					</button>
				</div>
			</div>

			{#if !locked.includes('traits')}
				<Autocomplete
					label={m.catalog_traits()}
					placeholder={m.catalog_any_trait()}
					selected={chosen('traits', 'traits')}
					fetcher={async (text) => searchFacet(facetsState.current?.traits, text)}
					getId={(row: FacetValue) => row.value}
					getLabel={(row: FacetValue) => row.label}
					onchange={(rows) =>
						put(
							'traits',
							'in',
							rows.map((row) => row.value)
						)}
				/>
			{/if}
			{#if !locked.includes('keywords')}
				<Autocomplete
					label={m.catalog_keywords()}
					placeholder={m.catalog_any_keyword()}
					selected={chosen('keywords', 'keywords')}
					fetcher={async (text) => searchFacet(facetsState.current?.keywords, text)}
					getId={(row: FacetValue) => row.value}
					getLabel={(row: FacetValue) => row.label}
					onchange={(rows) =>
						put(
							'keywords',
							'in',
							rows.map((row) => row.value)
						)}
				/>
			{/if}
			{#if !locked.includes('artist')}
				<Autocomplete
					label={m.catalog_artist()}
					placeholder={m.catalog_any_artist()}
					single
					selected={chosen('artist', 'artists')}
					fetcher={async (text) => searchFacet(facetsState.current?.artists, text)}
					getId={(row: FacetValue) => row.value}
					getLabel={(row: FacetValue) => row.label}
					onchange={(rows) =>
						put(
							'artist',
							'in',
							rows.map((row) => row.value)
						)}
				/>
			{/if}

			<!-- Ranges span the panel: five pairs of boxes read as a table, and split
				 across columns they read as five unrelated fields. -->
			<div
				class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:col-span-2 lg:col-span-3 lg:grid-cols-5"
			>
				{#each RANGES as range (range.field)}
					{@const [low, high] = bounds(range.field)}
					<fieldset class="flex flex-col gap-1">
						<legend class="mb-1 text-xs font-semibold text-muted-foreground">{range.label}</legend>
						<div class="flex items-center gap-1.5">
							<input
								type="number"
								inputmode="numeric"
								min="0"
								value={low}
								aria-label={`${range.label} ${m.catalog_range_min()}`}
								placeholder={m.catalog_range_min()}
								onchange={(event) => setBound(range.field, 0, event.currentTarget.value)}
								class="h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
							/>
							<span class="text-xs text-muted-foreground" aria-hidden="true">–</span>
							<input
								type="number"
								inputmode="numeric"
								min="0"
								value={high}
								aria-label={`${range.label} ${m.catalog_range_max()}`}
								placeholder={m.catalog_range_max()}
								onchange={(event) => setBound(range.field, 1, event.currentTarget.value)}
								class="h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm"
							/>
						</div>
					</fieldset>
				{/each}
			</div>

			<div class="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
				{@render group(m.catalog_sort())}
				<div class="flex flex-wrap gap-1.5">
					{#each SORTS as sort (sort.field)}
						<button
							type="button"
							class={chip(sortField === sort.field)}
							aria-pressed={sortField === sort.field}
							onclick={() => setSort(sort.field)}
						>
							{sort.label}
						</button>
					{/each}
				</div>
			</div>
		</div>
	{/if}
</div>
