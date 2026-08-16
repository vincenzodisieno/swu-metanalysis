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
	import { m } from '$lib/paraglide/messages';
	import { createScrollMemory } from '$lib/scroll-memory.svelte';
	import { fitViewport } from '$lib/viewport.svelte';
	import type { ListSort } from '$shared/list_query';
	import Button from './Button.svelte';
	import Skeleton from './Skeleton.svelte';
	import type { EmptyAction } from './StateMessage.svelte';
	import TableHeaderCell from './TableHeaderCell.svelte';
	import TableStateRow from './TableStateRow.svelte';

	/** Enough to fill the shortest capped table; more would only scroll. */
	const SKELETON_ROWS = 8;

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
		/**
		 * Caps the table's height and scrolls it inside the box, pinning the head.
		 *
		 * For the tables that are read rather than paged through - a decklist is
		 * sixty rows and the meta is every archetype in the format. Without it the
		 * page is metres long, reaching the bottom means losing the headings, and
		 * a phone has no way to get back to them but to scroll all the way up.
		 */
		maxHeight?: string;
		/**
		 * The same thing as `maxHeight`, measured instead of guessed: the box is
		 * capped at whatever is left of the screen below it. See fitViewport for
		 * why a constant could not be right on both a laptop and a phone.
		 */
		fit?: boolean;
		/**
		 * Distinguishes two tables that live at one URL, so their remembered
		 * scroll positions do not overwrite each other. See createScrollMemory.
		 */
		scrollKey?: string;
		/** Shown instead of the bare "nothing here"; see EmptyAction. */
		emptyAction?: EmptyAction;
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
		onSort,
		maxHeight,
		fit = false,
		scrollKey = '',
		emptyAction
	}: Props = $props();

	const capped = $derived(fit || maxHeight !== undefined);

	let scrollEl = $state<HTMLDivElement>();
	const memory = createScrollMemory(() => scrollKey);

	$effect(() => {
		if (!scrollEl) return;
		// Every row is really in the DOM here, so the pixel offset is stable and
		// there is no index to anchor to.
		return memory.attach(scrollEl, () => ({ count: rows.length, index: null, offset: 0 }));
	});

	// Reading rows.length is what makes this wait for them: the offset cannot be
	// applied to a table that has not been filled in yet.
	$effect(() => {
		const loaded = rows.length;
		if (!scrollEl || loaded === 0) return;
		return memory.applyWhenReady(scrollEl);
	});
</script>

<div class="overflow-hidden rounded-lg border border-border">
	<!-- Column rules as well as row rules: these tables are read across as much
		 as down, and the eye needs the vertical guide to stay on a row. -->
	<div
		bind:this={scrollEl}
		class="scrollbar-visible overflow-x-auto"
		class:overflow-y-auto={capped}
		style={maxHeight ? `max-height: ${maxHeight}` : undefined}
		use:fitViewport={{ enabled: fit }}
	>
		<table
			class="w-full text-left text-base [&_td:not(:last-child)]:border-r [&_td:not(:last-child)]:border-border/50 [&_th:not(:last-child)]:border-r [&_th:not(:last-child)]:border-border/50"
		>
			<!-- Opaque, not the translucent muted the flat table uses: rows scroll
				 underneath a pinned head, and a see-through one shows them. -->
			<thead
				class="border-b border-border text-muted-foreground {capped
					? 'sticky top-0 z-10 bg-muted'
					: 'bg-muted/50'}"
			>
				<tr>
					{#each columns as column (column.key)}
						<th class="px-3 py-3.5 font-medium whitespace-nowrap sm:px-4 {column.class ?? ''}">
							<TableHeaderCell {column} {sort} {onSort} />
						</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-border">
				{#if loading}
					<!-- Rows of the right shape rather than one line saying "Loading":
						 the table keeps the height it is about to have, so the page under
						 it stops jumping when the data lands. -->
					{#each { length: SKELETON_ROWS }, row (row)}
						<tr aria-hidden="true">
							{#each columns as column (column.key)}
								<td class="px-3 py-3.5 sm:px-4 {column.class ?? ''}">
									<Skeleton class="h-4 w-full max-w-40" />
								</td>
							{/each}
						</tr>
					{/each}
				{:else if error}
					<TableStateRow state="error" colspan={columns.length} />
				{:else if rows.length === 0}
					<TableStateRow state="empty" colspan={columns.length} {emptyAction} />
				{:else}
					{#each rows as row (rowKey(row))}
						<tr class="hover:bg-accent/50">
							{#each columns as column (column.key)}
								<td class="px-3 py-3.5 sm:px-4 {column.class ?? ''}">{@render column.cell(row)}</td>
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
