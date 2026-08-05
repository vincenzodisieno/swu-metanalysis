<script lang="ts">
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

	function dateBound(field: string, index: 0 | 1): string | undefined {
		const value = query.valueOf(field);
		return Array.isArray(value) ? (value[index] as string | undefined) : undefined;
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
		<span class="flex items-center gap-2 text-sm font-medium text-muted-foreground">
			<FilterIcon class="size-4 shrink-0" aria-hidden="true" />
			{m.filters_title()}
		</span>
		{#if query.active > 0}
			<Button variant="ghost" size="sm" onclick={() => query.clearAll()}>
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
	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
		{#each filters as descriptor (descriptor.field)}
			<div class="flex min-w-0 flex-col gap-1">
				{#if descriptor.type === 'select'}
					{@const value = query.valueOf(descriptor.field)}
					<label class="text-xs text-muted-foreground" for="filter-{descriptor.field}">
						{descriptor.label}
					</label>
					<select
						id="filter-{descriptor.field}"
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none"
						value={value === undefined ? '' : String(value)}
						onchange={(event) =>
							query.set(
								descriptor.field,
								descriptor.operator ?? 'eq',
								event.currentTarget.value || null
							)}
					>
						<option value="">{m.filters_any()}</option>
						{#each descriptor.options as option (option.value)}
							<option value={option.value}>{option.label}</option>
						{/each}
					</select>
				{:else if descriptor.type === 'autocomplete'}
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
