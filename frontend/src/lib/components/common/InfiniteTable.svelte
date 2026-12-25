<script lang="ts" generics="T">
	import { untrack, type Snippet } from 'svelte';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { get } from 'svelte/store';
	import { m } from '$lib/paraglide/messages';
	import { createScrollMemory } from '$lib/scroll-memory.svelte';
	import { createCompact, fitViewport } from '$lib/viewport.svelte';
	import { MAX_PER_PAGE } from '$shared/pagination';
	import type { ListSort } from '$shared/list_query';
	import { alignClass, CELL_CLASS, type Column } from './Table.svelte';
	import Select from './Select.svelte';
	import StateMessage, { type EmptyAction } from './StateMessage.svelte';
	import TableHeaderCell from './TableHeaderCell.svelte';
	import TableStateRow from './TableStateRow.svelte';

	interface Props {
		columns: Column<T>[];
		loadMore: (startIndex: number, count: number) => Promise<T[]> | T[];
		resetKey?: unknown;
		error?: boolean;
		pageSize?: number;
		rowHeight?: number;
		maxHeight?: string;
		/**
		 * Caps the box at the room left under it; see fitViewport. On by default:
		 * a virtualised list needs its own scrolling box to know which rows exist.
		 */
		fit?: boolean;
		sort?: ListSort[];
		/** Called with the column's `sortField`; the caller cycles the direction. */
		onSort?: (field: string) => void;
		/** Distinguishes two tables at one URL; see createScrollMemory. */
		scrollKey?: string;
		emptyAction?: EmptyAction;
		/**
		 * One row drawn as a card below `sm`: five columns in 390px is three
		 * characters each. Without it phones get the table, fine for short ones.
		 */
		card?: Snippet<[T]>;
		/** The virtualiser's starting guess for a card; it measures the real ones. */
		cardHeight?: number;
		/**
		 * The first page from the server load, so crawlers and link previews see
		 * rows. Trusted only while `resetKey` still matches `initialKey`.
		 */
		initial?: T[];
		/** The `resetKey` the `initial` rows were fetched for. */
		initialKey?: unknown;
	}

	let {
		columns,
		loadMore,
		resetKey = undefined,
		error = false,
		pageSize = 30,
		rowHeight = 44,
		maxHeight = '32rem',
		fit = true,
		sort = [],
		onSort,
		scrollKey = '',
		emptyAction,
		card,
		cardHeight = 112,
		initial = undefined,
		initialKey = undefined
	}: Props = $props();

	const compact = createCompact();

	const asCards = $derived(compact.current && card !== undefined);

	// Sort buttons for the card layout, which has no column headings to click.
	const sortable = $derived(onSort ? columns.filter((column) => column.sortField) : []);
	const activeSort = $derived(sort[0]?.field ?? null);

	const memory = createScrollMemory(() => scrollKey);

	// Seeded in the initial value, not an effect: effects do not run during SSR.
	const seeded = untrack(() => initial);
	let items = $state<T[]>(seeded ?? []);
	let exhausted = $state(untrack(() => (seeded?.length ?? pageSize) < pageSize));
	let fetching = $state(false);
	let scrollEl = $state<HTMLDivElement>();

	/*
	 * Column widths are measured from the first batch and pinned: with only a
	 * window of rows mounted, auto layout re-sized columns on scroll and the
	 * sticky header jumped. The table gets the widths' sum (scaled up to fill the
	 * box), since fixed columns that do not add up to the table width overlap.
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
		// Nothing to pin in the card list: it has one column by construction.
		if (asCards || items.length === 0 || !scrollEl || !headRow) return;

		if (!pinned) {
			// Next frame: the batch just rendered brings in the vertical scrollbar,
			// and measuring earlier reads a box one scrollbar too wide.
			const frame = requestAnimationFrame(measure);
			return () => cancelAnimationFrame(frame);
		}

		// A resize can add or drop a column at a breakpoint. Unpin so the next
		// measure reads the content rather than the pinned widths.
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

	const estimate = $derived(asCards ? cardHeight : rowHeight);

	// The virtualiser is typed to the element it was created with, but it only
	// ever reads the node's box - and the card list hands it divs, not rows.
	function measureRow(node: HTMLElement) {
		get(virtualizerStore).measureElement(node as HTMLDivElement);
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

	/** Caps the rows a scroll restore may refetch; past it the reader lands here. */
	const RESTORE_LIMIT = 600;

	/**
	 * Refetches the first `target` rows in MAX_PER_PAGE chunks: one request over
	 * the server's cap fails validation and reads as an empty list. `loadMore`
	 * derives the page from `startIndex / count`, so keep the two aligned.
	 */
	async function refill(target: number) {
		if (fetching || exhausted) return;
		fetching = true;
		const gen = generation;

		let collected: T[] = [];
		while (collected.length < target) {
			const batch = await loadMore(collected.length, MAX_PER_PAGE);
			if (gen !== generation) return;

			collected = [...collected, ...batch];
			items = collected;
			if (batch.length < MAX_PER_PAGE) {
				exhausted = true;
				break;
			}
		}

		fetching = false;
	}

	// Primed with the seed's key, or the reset below fires on mount and throws
	// away the rows the server just sent.
	let lastResetKey: unknown = seeded === undefined ? undefined : untrack(() => initialKey);
	$effect(() => {
		if (resetKey === lastResetKey) return;
		lastResetKey = resetKey;
		generation++;
		items = [];
		exhausted = false;
		fetching = false;
		// The pinned widths were measured on the content being thrown away.
		pinned = null;
		scrollEl?.scrollTo({ top: 0 });
	});

	$effect(() => {
		const size = estimate;
		get(virtualizerStore).setOptions({
			count: exhausted ? items.length : items.length + 1,
			getScrollElement: () => scrollEl ?? null,
			estimateSize: () => size,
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

	function hiddenAbove(box: HTMLElement, index: number): number {
		const row = box.querySelector(`[data-index="${index}"]`);
		return row ? box.getBoundingClientRect().top - row.getBoundingClientRect().top : 0;
	}

	/**
	 * The row the top edge cuts through and how much of it is hidden, which is
	 * what a restore aims at. Not `getVirtualItems()[0]`, which includes overscan
	 * rows above the viewport.
	 */
	function topRow(): { index: number | null; offset: number } {
		if (!scrollEl) return { index: null, offset: 0 };
		const top = scrollEl.scrollTop;
		const rows = get(virtualizerStore).getVirtualItems();
		const visible = rows.find((row) => row.start + row.size > top) ?? rows.at(-1);
		if (!visible) return { index: null, offset: 0 };

		// Off the rendered row, not the virtualiser's coordinates: those include
		// the table head, a header's height of drift on every restore.
		return { index: visible.index, offset: hiddenAbove(scrollEl, visible.index) };
	}

	$effect(() => {
		if (!scrollEl) return;
		return memory.attach(scrollEl, () => ({ count: items.length, ...topRow() }));
	});

	/**
	 * `resetKey` is included because on mount a refill started first is discarded
	 * by the reset's generation bump, so the restore has to run again after it.
	 */
	const restoreSignal = $derived({ loaded: items.length, reset: resetKey });

	// Rows have to be loaded before an offset can be restored; they are refilled
	// in large chunks rather than replayed batch by batch.
	$effect(() => {
		const loaded = restoreSignal.loaded;
		if (!scrollEl) return;
		const element = scrollEl;
		const target = Math.min(memory.wantedCount, RESTORE_LIMIT);

		// A zero-height box (behind a breakpoint or a closed panel) is not on
		// screen; refilling it would fetch the list for nothing.
		if (loaded < target && !exhausted && element.clientHeight > 0) {
			refill(target);
			return;
		}

		// Two frames: scrollToIndex moves the offset, but its rows lay out only
		// afterwards, so the fine adjustment measures the next frame.
		let anchored = false;

		return memory.applyWhenReady(element, (saved) => {
			if (saved.index === null) return true;
			// Clamped: the list may have shrunk, and scrolling past its end does nothing.
			const row = Math.min(saved.index, items.length - 1);
			if (row < 0) return false;

			if (!anchored) {
				get(virtualizerStore).scrollToIndex(row, { align: 'start' });
				anchored = true;
				return false;
			}

			// Re-hide exactly as much of the anchor row as was scrolled past.
			element.scrollTop += saved.offset - hiddenAbove(element, row);
			return true;
		});
	});
</script>

{#snippet listState(state: 'error' | 'loading' | 'empty' | 'loadingMore')}
	<div
		class="px-4 py-6 {state === 'error' ? 'text-destructive' : 'text-muted-foreground'} {state ===
		'loadingMore'
			? 'py-3 text-center text-sm'
			: ''}"
	>
		<StateMessage {state} emptyAction={state === 'empty' ? emptyAction : undefined} />
	</div>
{/snippet}

{#if asCards && sortable.length > 0 && onSort}
	{@const direction = sort[0]?.direction}
	<div class="mb-2 flex items-center gap-2">
		<Select
			label={m.common_sort_by()}
			icon={ArrowUpDown}
			options={sortable.map((column) => ({ value: column.sortField!, label: column.header }))}
			value={activeSort ?? ''}
			onchange={(field) => onSort(field)}
		/>
		{#if activeSort}
			<button
				type="button"
				class="flex size-10 items-center justify-center rounded-md border border-border bg-card"
				aria-label={m.sort_flip()}
				onclick={() => onSort(activeSort)}
			>
				{#if direction === 'asc'}
					<ArrowUp class="size-4" aria-hidden="true" />
				{:else}
					<ArrowDown class="size-4" aria-hidden="true" />
				{/if}
			</button>
		{/if}
	</div>
{/if}

<div class="overflow-hidden rounded-lg border border-border bg-card">
	<div
		class="scrollbar-visible relative overflow-x-auto"
		style="max-height: {maxHeight}; overflow-y: auto;"
		bind:this={scrollEl}
		use:fitViewport={{ enabled: fit }}
	>
		{#if asCards && card}
			<div class="divide-y divide-border">
				{#if error && items.length === 0}
					{@render listState('error')}
				{:else if items.length === 0 && fetching}
					{@render listState('loading')}
				{:else if items.length === 0}
					{@render listState('empty')}
				{:else}
					{@const virtualItems = $virtualizerStore.getVirtualItems()}
					{@const paddingTop = virtualItems[0]?.start ?? 0}
					{@const paddingBottom =
						$virtualizerStore.getTotalSize() - (virtualItems.at(-1)?.end ?? 0)}
					{#if paddingTop > 0}
						<div style="height: {paddingTop}px"></div>
					{/if}
					{#each virtualItems as virtualRow (virtualRow.key)}
						{#if virtualRow.index < items.length}
							<div data-index={virtualRow.index} use:measureRow class="active:bg-accent/50">
								{@render card(items[virtualRow.index])}
							</div>
						{:else}
							{@render listState('loadingMore')}
						{/if}
					{/each}
					{#if paddingBottom > 0}
						<div style="height: {paddingBottom}px"></div>
					{/if}
				{/if}
			</div>
		{:else}
			<!-- Fixed layout only once widths are measured; see `pinned`. -->
			<table
				class="min-w-full text-left text-[0.95rem] {pinned ? 'table-fixed' : 'w-full'}"
				style={pinned ? `width: ${pinned.total}px` : undefined}
			>
				<thead
					class="sticky top-0 z-10 border-b border-border bg-muted text-[0.8125rem] text-muted-foreground"
				>
					<tr bind:this={headRow}>
						{#each columns as column, index (column.key)}
							<th
								class="{CELL_CLASS} h-10 font-medium whitespace-nowrap {alignClass(
									column
								)} {column.class ?? ''}"
								style={pinned ? `width: ${pinned.widths[index]}px` : undefined}
							>
								<TableHeaderCell {column} {sort} {onSort} />
							</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-border">
					{#if error && items.length === 0}
						<TableStateRow state="error" colspan={columns.length} />
					{:else if items.length === 0 && fetching}
						<TableStateRow state="loading" colspan={columns.length} />
					{:else if items.length === 0}
						<TableStateRow state="empty" colspan={columns.length} {emptyAction} />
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
										<td class="{CELL_CLASS} py-2 {alignClass(column)} {column.class ?? ''}">
											{@render column.cell(row)}
										</td>
									{/each}
								</tr>
							{:else}
								<TableStateRow state="loadingMore" colspan={columns.length} height={rowHeight} />
							{/if}
						{/each}
						{#if paddingBottom > 0}
							<tr style="height: {paddingBottom}px"
								><td class="p-0" colspan={columns.length}></td></tr
							>
						{/if}
					{/if}
				</tbody>
			</table>
		{/if}
	</div>
</div>
