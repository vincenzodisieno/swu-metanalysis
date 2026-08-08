<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FilterIcon from '@lucide/svelte/icons/filter';
	import X from '@lucide/svelte/icons/x';
	import Autocomplete from './Autocomplete.svelte';
	import Button from './Button.svelte';
	import DateRangePicker from './DateRangePicker.svelte';
	import Input from './Input.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { FilterDescriptor, FilterOption, ListQueryState } from '$lib/list-query.svelte';

	/**
	 * A list page's filters, rendered from what the page declares.
	 *
	 * The page owns the descriptors and the state; this only knows how to draw a
	 * control per kind and write the result back. Adding a filter to a page is a
	 * line in its descriptor array - there is nothing to add here unless the kind
	 * of control is new.
	 */
	interface Props {
		filters: FilterDescriptor[];
		query: ListQueryState;
	}

	let { filters, query }: Props = $props();

	/**
	 * Counted over the descriptors, not over the whole query: a page can hold
	 * filters it does not draw - the player list narrows by the stored set and
	 * format while showing only a name box - and counting those said "Filters (4)"
	 * above a bar with one control in it.
	 */
	const applied = $derived(
		filters.filter((descriptor) => query.valueOf(descriptor.field) !== undefined).length
	);

	/**
	 * Collapsed until the reader asks for it: a filter bar is a control panel,
	 * not content, and on a phone an open one is a screenful of inputs between
	 * the heading and the table that was the point of the page. Opening it is
	 * one tap; the count on the toggle says whether anything is applied without
	 * unfolding it.
	 *
	 * Once opened it stays open, including while a control is being used - the
	 * bar cannot fold away under the hand that is filtering with it.
	 */
	let open = $state(false);

	/** Autocomplete works in objects; the query holds the plain values. */
	function selectedOf(descriptor: FilterDescriptor & { type: 'autocomplete' }): FilterOption[] {
		const value = query.valueOf(descriptor.field);
		if (value === undefined) return [];
		const values = Array.isArray(value) ? value.map(String) : [String(value)];
		return values.map(
			(item) =>
				descriptor.options?.find((option) => option.value === item) ?? { value: item, label: item }
		);
	}

	function commitAutocomplete(
		descriptor: FilterDescriptor & { type: 'autocomplete' },
		selected: FilterOption[]
	) {
		if (descriptor.multiple) {
			query.set(
				descriptor.field,
				'in',
				selected.map((option) => option.value)
			);
			return;
		}
		query.set(descriptor.field, 'eq', selected[0]?.value ?? null);
	}

	/** Local when the page handed over the whole list, remote when it did not. */
	function fetcher(descriptor: FilterDescriptor & { type: 'autocomplete' }) {
		return async (search: string) => {
			if (descriptor.fetch) return descriptor.fetch(search);
			const needle = search.trim().toLowerCase();
			const options = descriptor.options ?? [];
			return needle === ''
				? options
				: options.filter((option) => option.label.toLowerCase().includes(needle));
		};
	}

	/** Same reason as `applied`: clearing the bar cannot drop a filter it hides. */
	function clearShown() {
		for (const descriptor of filters) query.clear(descriptor.field);
	}

	/**
	 * A one-sided range is stored as gte or lte with a bare string, so reading
	 * only the two-element array left the picker looking empty while the filter
	 * was applied - and the next edit then wrote a range the reader had not asked
	 * for, because the bound that was already there had not been read back.
	 */
	function dateBound(field: string, index: 0 | 1): string | undefined {
		const filter = query.filters.find((candidate) => candidate.field === field);
		if (!filter) return undefined;
		if (Array.isArray(filter.value)) return filter.value[index] as string | undefined;
		if (filter.operator === 'gte') return index === 0 ? String(filter.value) : undefined;
		if (filter.operator === 'lte') return index === 1 ? String(filter.value) : undefined;
		return undefined;
	}

	function commitDate(field: string, from?: string, to?: string) {
		// Half a range is still a bound worth applying, so an open end becomes a
		// one-sided comparison rather than being thrown away until both are set.
		if (from && to) query.set(field, 'between', [from, to]);
		else if (from) query.set(field, 'gte', from);
		else if (to) query.set(field, 'lte', to);
		else query.clear(field);
	}
</script>

<div class="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:p-4">
	<div class="flex items-center justify-between gap-4">
		<button
			type="button"
			class="flex items-center gap-2 rounded text-sm font-medium text-muted-foreground hover:text-foreground"
			aria-expanded={open}
			aria-controls="filter-bar-controls"
			onclick={() => (open = !open)}
		>
			<FilterIcon class="size-4 shrink-0" aria-hidden="true" />
			{m.filters_title()}
			{#if applied > 0}
				<span class="tabular-nums">({applied})</span>
			{/if}
			{#if open}
				<ChevronDown class="size-4 shrink-0" aria-hidden="true" />
			{:else}
				<ChevronRight class="size-4 shrink-0" aria-hidden="true" />
			{/if}
		</button>
		{#if applied > 0}
			<Button variant="ghost" size="sm" onclick={clearShown}>
				{#snippet leadingIcon()}
					<X class="size-4" aria-hidden="true" />
				{/snippet}
				{m.filters_clear()}
			</Button>
		{/if}
	</div>

	<!-- One column on a phone, and never a fixed width: a filter control that
		 outgrows a 390px viewport is what puts a horizontal scrollbar on a page
		 that has no wide content of its own. -->
	<div
		id="filter-bar-controls"
		class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
		class:hidden={!open}
	>
		{#each filters as descriptor (descriptor.field)}
			<div class="flex min-w-0 flex-col gap-1">
				{#if descriptor.type === 'autocomplete'}
					{@const selected = selectedOf(descriptor)}
					<Autocomplete
						label={descriptor.label}
						placeholder={m.filters_search()}
						single={!descriptor.multiple}
						{selected}
						fetcher={fetcher(descriptor)}
						getId={(option: FilterOption) => option.value}
						getLabel={(option: FilterOption) => option.label}
						onchange={(next: FilterOption[]) => commitAutocomplete(descriptor, next)}
					/>
				{:else if descriptor.type === 'dateRange'}
					<DateRangePicker
						label={descriptor.label}
						from={dateBound(descriptor.field, 0)}
						to={dateBound(descriptor.field, 1)}
						onchange={(from?: string, to?: string) => commitDate(descriptor.field, from, to)}
					/>
				{:else}
					{@const value = query.valueOf(descriptor.field)}
					<Input
						label={descriptor.label}
						value={value === undefined ? '' : String(value)}
						placeholder={m.filters_search()}
						oninput={(event: Event) =>
							query.set(
								descriptor.field,
								'contains',
								(event.currentTarget as HTMLInputElement).value
							)}
					/>
				{/if}
			</div>
		{/each}
	</div>
</div>
