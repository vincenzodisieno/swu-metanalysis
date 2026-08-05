<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface Column<T> {
		key: string;
		header: string;
		cell: Snippet<[T]>;
		class?: string;
		/**
		 * The ListQuery field this column orders by. Absent, the header is plain
		 * text: a column nobody can usefully order by should not offer to.
		 */
		sortField?: string;
	}
</script>

<script lang="ts" generics="T">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Inbox from '@lucide/svelte/icons/inbox';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import { m } from '$lib/paraglide/messages';
	import type { ListSort } from '$shared/list_query';
	import Button from './Button.svelte';

	interface Props {
		columns: Column<T>[];
		rows: T[];
		rowKey: (row: T) => string | number;
		loading?: boolean;
		error?: boolean;
		page?: number;
		lastPage?: number;
		onPageChange?: (page: number) => void;
		/** Current order, so a header can show which way it is pointing. */
		sort?: ListSort[];
		/** Called with the column's `sortField`; the caller cycles the direction. */
		onSort?: (field: string) => void;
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
		sort = [],
		onSort
	}: Props = $props();

	const directionOf = (field?: string) =>
		field ? (sort.find((entry) => entry.field === field)?.direction ?? null) : null;
</script>

{#snippet headerCell(column: Column<T>)}
	{@const direction = directionOf(column.sortField)}
	{#if column.sortField && onSort}
		<button
			type="button"
			class="inline-flex items-center gap-1 hover:text-foreground {direction
				? 'text-foreground'
				: ''}"
			aria-label={m.sort_by({ column: column.header })}
			onclick={() => onSort(column.sortField!)}
		>
			{column.header}
			{#if direction === 'asc'}
				<ArrowUp class="size-3.5 shrink-0" aria-hidden="true" />
			{:else if direction === 'desc'}
				<ArrowDown class="size-3.5 shrink-0" aria-hidden="true" />
			{:else}
				<ChevronsUpDown class="size-3.5 shrink-0 opacity-40" aria-hidden="true" />
			{/if}
		</button>
	{:else}
		{column.header}
	{/if}
{/snippet}

<div class="overflow-hidden rounded-lg border border-border">
	<!-- Column rules as well as row rules: these tables are read across as much
		 as down, and the eye needs the vertical guide to stay on a row. -->
	<div class="scrollbar-visible overflow-x-auto">
		<table
			class="w-full text-left text-sm [&_td:not(:last-child)]:border-r [&_td:not(:last-child)]:border-border/50 [&_th:not(:last-child)]:border-r [&_th:not(:last-child)]:border-border/50"
		>
			<thead class="border-b border-border bg-muted/50 text-muted-foreground">
				<tr>
					{#each columns as column (column.key)}
						<th class="px-3 py-3 font-medium sm:px-4 {column.class ?? ''}">
							{@render headerCell(column)}
						</th>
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
								<td class="px-3 py-3 sm:px-4 {column.class ?? ''}">{@render column.cell(row)}</td>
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
