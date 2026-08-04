<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface Column<T> {
		key: string;
		header: string;
		cell: Snippet<[T]>;
		class?: string;
	}

	export type FilterDef =
		| { key: string; label: string; type: 'text'; placeholder?: string }
		| {
				key: string;
				label: string;
				type: 'select';
				options: { value: string; label: string }[];
				placeholder?: string;
		  };
</script>

<script lang="ts" generics="T">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Inbox from '@lucide/svelte/icons/inbox';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Search from '@lucide/svelte/icons/search';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { m } from '$lib/paraglide/messages';
	import { debounce } from '$lib/utils';
	import Button from './Button.svelte';
	import Input from './Input.svelte';
	import FilterChips, { type FilterModifier } from './FilterChips.svelte';

	interface Props {
		columns: Column<T>[];
		rows: T[];
		rowKey: (row: T) => string | number;
		loading?: boolean;
		error?: boolean;
		page?: number;
		lastPage?: number;
		onPageChange?: (page: number) => void;
		filters?: FilterDef[];
		/** Saved filter templates shown as toggle chips above the table. */
		modifiers?: FilterModifier[];
		filterValues?: Record<string, string>;
		onFilterChange?: (values: Record<string, string>) => void;
	}

	let {
		columns,
		rows,
		rowKey,
		loading = false,
		error = false,
		page,
		lastPage,
		onPageChange,
		filters = [],
		modifiers = [],
		filterValues = {},
		onFilterChange
	}: Props = $props();

	const emitFilterChange = debounce(
		(values: Record<string, string>) => onFilterChange?.(values),
		300
	);

	function updateTextFilter(key: string, value: string) {
		emitFilterChange({ ...filterValues, [key]: value });
	}

	function updateSelectFilter(key: string, value: string) {
		onFilterChange?.({ ...filterValues, [key]: value });
	}
</script>

<div class="overflow-hidden rounded-lg border border-border">
	{#if filters.length > 0 || modifiers.length > 0}
		<div class="flex flex-wrap items-center gap-3 border-b border-border p-4">
			<FilterChips
				{modifiers}
				values={filterValues}
				onChange={(values) => onFilterChange?.(values)}
			/>
			{#each filters as filter (filter.key)}
				{#if filter.type === 'text'}
					<Input
						aria-label={filter.label}
						placeholder={filter.placeholder ?? filter.label}
						value={filterValues[filter.key] ?? ''}
						oninput={(event) => updateTextFilter(filter.key, event.currentTarget.value)}
						class="max-w-2xs"
					>
						{#snippet leadingIcon()}
							<Search class="size-4" aria-hidden="true" />
						{/snippet}
					</Input>
				{:else}
					<select
						aria-label={filter.label}
						class="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
						value={filterValues[filter.key] ?? ''}
						onchange={(event) => updateSelectFilter(filter.key, event.currentTarget.value)}
					>
						<option value="">{filter.placeholder ?? filter.label}</option>
						{#each filter.options as option (option.value)}
							<option value={option.value}>{option.label}</option>
						{/each}
					</select>
				{/if}
			{/each}
		</div>
	{/if}
	<div class="overflow-x-auto">
		<table class="w-full text-left text-sm">
			<thead class="border-b border-border bg-muted/50 text-muted-foreground">
				<tr>
					{#each columns as column (column.key)}
						<th class="px-4 py-3 font-medium {column.class ?? ''}">{column.header}</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-border">
				{#if loading}
					<tr>
						<td class="px-4 py-6 text-muted-foreground" colspan={columns.length}>
							<span class="flex items-center gap-2">
								<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
								{m.common_loading()}
							</span>
						</td>
					</tr>
				{:else if error}
					<tr>
						<td class="px-4 py-6 text-destructive" colspan={columns.length}>
							<span class="flex items-center gap-2">
								<TriangleAlert class="size-4" aria-hidden="true" />
								{m.common_error_loading()}
							</span>
						</td>
					</tr>
				{:else if rows.length === 0}
					<tr>
						<td class="px-4 py-6 text-muted-foreground" colspan={columns.length}>
							<span class="flex items-center gap-2">
								<Inbox class="size-4" aria-hidden="true" />
								{m.common_no_results()}
							</span>
						</td>
					</tr>
				{:else}
					{#each rows as row (rowKey(row))}
						<tr class="hover:bg-accent/50">
							{#each columns as column (column.key)}
								<td class="px-4 py-3 {column.class ?? ''}">{@render column.cell(row)}</td>
							{/each}
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	{#if page !== undefined && lastPage !== undefined && onPageChange}
		<div class="flex items-center justify-between border-t border-border px-4 py-3">
			<span class="text-sm text-muted-foreground">{m.common_page_of({ page, lastPage })}</span>
			<div class="flex gap-2">
				<Button
					variant="outline"
					size="sm"
					disabled={page <= 1}
					onclick={() => onPageChange(page - 1)}
				>
					{#snippet leadingIcon()}
						<ChevronLeft class="size-4" aria-hidden="true" />
					{/snippet}
					{m.common_previous()}
				</Button>
				<Button
					variant="outline"
					size="sm"
					disabled={page >= lastPage}
					onclick={() => onPageChange(page + 1)}
				>
					{m.common_next()}
					{#snippet trailingIcon()}
						<ChevronRight class="size-4" aria-hidden="true" />
					{/snippet}
				</Button>
			</div>
		</div>
	{/if}
</div>
