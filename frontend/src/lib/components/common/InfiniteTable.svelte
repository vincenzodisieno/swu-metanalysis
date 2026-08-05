<script lang="ts" generics="T">
	import Inbox from '@lucide/svelte/icons/inbox';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { get } from 'svelte/store';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import { m } from '$lib/paraglide/messages';
	import type { ListSort } from '$shared/list_query';
	import type { Column } from './Table.svelte';

	interface Props {
		columns: Column<T>[];
		loadMore: (startIndex: number, count: number) => Promise<T[]> | T[];
		resetKey?: unknown;
		error?: boolean;
		pageSize?: number;
		rowHeight?: number;
		maxHeight?: string;
		/** Current order, so a header can show which way it is pointing. */
		sort?: ListSort[];
		/** Called with the column's `sortField`; the caller cycles the direction. */
		onSort?: (field: string) => void;
	}

	let {
		columns,
		loadMore,
		resetKey = undefined,
		error = false,
		pageSize = 30,
		rowHeight = 44,
		maxHeight = '32rem',
		sort = [],
		onSort
	}: Props = $props();

	const directionOf = (field?: string) =>
		field ? (sort.find((entry) => entry.field === field)?.direction ?? null) : null;

	let items = $state<T[]>([]);
	let exhausted = $state(false);
	let fetching = $state(false);
	let scrollEl = $state<HTMLDivElement>();

	/*
	 * Column widths are measured once, from the first batch, and then pinned.
	 *
	 * Only a window of rows is ever mounted, so an auto layout re-sizes every
	 * column as rows swap in and out on scroll - and the sticky header, which
	 * shares those columns, visibly jumped with them. Taking the widths the
	 * browser worked out for the first batch and fixing the table to them keeps
	 * that content-derived layout without letting any later batch change it, so
	 * no page has to hand-declare a width per column.
	 *
	 * The pinned widths are absolute, and the table is given their sum: a table
	 * asked for a width its fixed columns do not add up to leaves the browser
	 * distributing the difference, which is how columns end up overlapping their
	 * neighbours. When the measured columns need less than the box, they are
	 * scaled up to fill it rather than leaving a gap; when they need more, the
	 * table stays wide and the box scrolls sideways, which is the same thing the
	 * auto layout did.
	 */
	let headRow = $state<HTMLTableRowElement>();
	let pinned = $state<{ widths: number[]; total: number } | null>(null);
	let measuredBoxWidth = 0;

	function measure() {
		if (!headRow || !scrollEl) return;
		const widths = [...headRow.cells].map((cell) => cell.getBoundingClientRect().width);
		const measured = widths.reduce((sum, width) => sum + width, 0);
		if (measured === 0) return;
		measuredBoxWidth = Math.round(scrollEl.clientWidth);
		const total = Math.max(measured, measuredBoxWidth);
		pinned = { widths: widths.map((width) => (width / measured) * total), total };
	}

	$effect(() => {
		if (items.length === 0 || !scrollEl || !headRow) return;

		if (!pinned) {
			// Next frame, not this one: the batch that just rendered is what brings
			// the vertical scrollbar in, and measuring before the browser has laid
			// it out reads a box that is a scrollbar too wide.
			const frame = requestAnimationFrame(measure);
			return () => cancelAnimationFrame(frame);
		}

		// A resize can add or drop a whole column at a breakpoint, so the widths
		// have to be taken again - which means unpinning first, or what comes back
		// is what was pinned rather than what the content asks for.
		const box = scrollEl;
		const observer = new ResizeObserver(() => {
			if (Math.round(box.clientWidth) !== measuredBoxWidth) pinned = null;
		});
		observer.observe(box);
		return () => observer.disconnect();
	});

	const virtualizerStore = createVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: 1,
		getScrollElement: () => scrollEl ?? null,
		estimateSize: () => rowHeight,
		overscan: 10
	});

	function measureRow(node: HTMLTableRowElement) {
		get(virtualizerStore).measureElement(node);
	}

	let generation = 0;

	async function fetchNextBatch() {
		if (fetching || exhausted) return;
		fetching = true;
		const gen = generation;
		const startIndex = items.length;
		const batch = await loadMore(startIndex, pageSize);
		if (gen !== generation) return;
		items = [...items, ...batch];
		if (batch.length < pageSize) exhausted = true;
		fetching = false;
	}

	let lastResetKey: unknown;
	$effect(() => {
		if (resetKey === lastResetKey) return;
		lastResetKey = resetKey;
		generation++;
		items = [];
		exhausted = false;
		fetching = false;
		// A filter change can swap the content for something a different width;
		// the pinned columns were measured against what is being thrown away.
		pinned = null;
		scrollEl?.scrollTo({ top: 0 });
	});

	$effect(() => {
		get(virtualizerStore).setOptions({
			count: exhausted ? items.length : items.length + 1,
			getScrollElement: () => scrollEl ?? null,
			estimateSize: () => rowHeight,
			overscan: 10
		});
	});

	$effect(() => {
		const virtualItems = $virtualizerStore.getVirtualItems();
		const lastItem = virtualItems[virtualItems.length - 1];
		if (lastItem && lastItem.index >= items.length - 1) {
			fetchNextBatch();
		}
	});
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
	<div
		class="scrollbar-visible overflow-x-auto"
		style="max-height: {maxHeight}; overflow-y: auto;"
		bind:this={scrollEl}
	>
		<!-- Column rules as well as row rules: read across as much as down.
			 Fixed layout only once the widths have been measured; until then the
			 auto layout is what works them out - see the note on `pinned`. -->
		<table
			class="min-w-full text-left text-sm [&_td:not(:last-child)]:border-r [&_td:not(:last-child)]:border-border/50 [&_th:not(:last-child)]:border-r [&_th:not(:last-child)]:border-border/50 {pinned
				? 'table-fixed'
				: 'w-full'}"
			style={pinned ? `width: ${pinned.total}px` : undefined}
		>
			<thead class="sticky top-0 border-b border-border bg-muted text-muted-foreground">
				<tr bind:this={headRow}>
					{#each columns as column, index (column.key)}
						<th
							class="px-3 py-3 font-medium sm:px-4 {column.class ?? ''}"
							style={pinned ? `width: ${pinned.widths[index]}px` : undefined}
						>
							{@render headerCell(column)}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-border">
				{#if error && items.length === 0}
					<tr>
						<td class="px-4 py-6 text-destructive" colspan={columns.length}>
							<span class="flex items-center gap-2">
								<TriangleAlert class="size-4" aria-hidden="true" />
								{m.common_error_loading()}
							</span>
						</td>
					</tr>
				{:else if items.length === 0 && fetching}
					<tr>
						<td class="px-4 py-6 text-muted-foreground" colspan={columns.length}>
							<span class="flex items-center gap-2">
								<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
								{m.common_loading()}
							</span>
						</td>
					</tr>
				{:else if items.length === 0}
					<tr>
						<td class="px-4 py-6 text-muted-foreground" colspan={columns.length}>
							<span class="flex items-center gap-2">
								<Inbox class="size-4" aria-hidden="true" />
								{m.common_no_results()}
							</span>
						</td>
					</tr>
				{:else}
					{@const virtualItems = $virtualizerStore.getVirtualItems()}
					{@const paddingTop = virtualItems[0]?.start ?? 0}
					{@const paddingBottom =
						$virtualizerStore.getTotalSize() - (virtualItems.at(-1)?.end ?? 0)}
					{#if paddingTop > 0}
						<tr style="height: {paddingTop}px"><td class="p-0" colspan={columns.length}></td></tr>
					{/if}
					{#each virtualItems as virtualRow (virtualRow.key)}
						{#if virtualRow.index < items.length}
							{@const row = items[virtualRow.index]}
							<tr class="hover:bg-accent/50" data-index={virtualRow.index} use:measureRow>
								{#each columns as column (column.key)}
									<td class="px-3 py-3 sm:px-4 {column.class ?? ''}">{@render column.cell(row)}</td>
								{/each}
							</tr>
						{:else}
							<tr style="height: {rowHeight}px">
								<td
									class="px-4 py-3 text-center text-sm text-muted-foreground"
									colspan={columns.length}
								>
									<span class="flex items-center justify-center gap-2">
										<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
										{m.common_loading_more()}
									</span>
								</td>
							</tr>
						{/if}
					{/each}
					{#if paddingBottom > 0}
						<tr style="height: {paddingBottom}px"><td class="p-0" colspan={columns.length}></td></tr
						>
					{/if}
				{/if}
			</tbody>
		</table>
	</div>
</div>
