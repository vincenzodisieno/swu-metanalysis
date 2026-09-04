<script lang="ts" generics="T">
	import { untrack, type Snippet } from 'svelte';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { get } from 'svelte/store';
	import { m } from '$lib/paraglide/messages';
	import { createScrollMemory } from '$lib/scroll-memory.svelte';
	import { createCompact, fitViewport } from '$lib/viewport.svelte';
	import { MAX_PER_PAGE } from '$shared/pagination';
	import type { ListSort } from '$shared/list_query';
	import type { Column } from './Table.svelte';
	import Button from './Button.svelte';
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
		 * Caps the box at the room left under it rather than at a constant; see
		 * fitViewport. On by default because a virtualised list has to scroll
		 * inside a box of its own - it is the box that tells it which rows exist.
		 */
		fit?: boolean;
		/** Current order, so a header can show which way it is pointing. */
		sort?: ListSort[];
		/** Called with the column's `sortField`; the caller cycles the direction. */
		onSort?: (field: string) => void;
		/** Distinguishes two tables at one URL; see createScrollMemory. */
		scrollKey?: string;
		/** Shown instead of the bare "nothing here"; see EmptyAction. */
		emptyAction?: EmptyAction;
		/**
		 * One row drawn as a card, for the narrow side of `sm`.
		 *
		 * Five columns of a tournament list inside 390px is three characters of
		 * each, and shrinking the type to fit makes a data table unreadable, which
		 * is the whole point of having it. A phone gets the same rows stacked
		 * instead - one card per row, the same data, laid out down rather than
		 * across. Without this the table is what a phone gets, which is right for
		 * the short ones.
		 */
		card?: Snippet<[T]>;
		/** The virtualiser's starting guess for a card; it measures the real ones. */
		cardHeight?: number;
		/**
		 * The first page, already fetched by the server load.
		 *
		 * Without it the table is empty in the document and fills itself once the
		 * browser has run: a crawler sees no rows, a shared link previews none, and
		 * a phone on event wifi watches an empty box. With it the rows are in the
		 * HTML and the first round trip is the one that was already made.
		 *
		 * Trusted only while `resetKey` still matches `initialKey` - the moment the
		 * reader moves a filter it is a different list, and the seed is stale.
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

	/** Cards only where there are cards to draw and no room to draw a table. */
	const asCards = $derived(compact.current && card !== undefined);

	/**
	 * The orders the headers would have offered, as buttons.
	 *
	 * A card list has no column headings to click, so without these swapping the
	 * table for cards would quietly take sorting away from the readers who have
	 * the least screen to sort by hand on.
	 */
	const sortable = $derived(onSort ? columns.filter((column) => column.sortField) : []);
	const activeSort = $derived(sort[0]?.field ?? null);

	const memory = createScrollMemory(() => scrollKey);

	/*
	 * Seeded straight into the initial value rather than in an effect: effects do
	 * not run while the server renders, and the whole point of the seed is to be
	 * in the document that leaves the server.
	 */
	const seeded = untrack(() => initial);
	let items = $state<T[]>(seeded ?? []);
	let exhausted = $state(untrack(() => (seeded?.length ?? pageSize) < pageSize));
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
		// Nothing to pin in the card list: it has one column by construction.
		if (asCards || items.length === 0 || !scrollEl || !headRow) return;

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

	/** A card is two or three times a row; the same estimate for both leaves the
	 *  list a screen short or a screen long until every card has been measured. */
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

	/**
	 * Ceiling on what a restore may ask for, so a reader who scrolled to row nine
	 * thousand cannot make the next visit fetch nine thousand rows. Past it they
	 * land as far down as this and scroll on from there.
	 */
	const RESTORE_LIMIT = 600;

	/**
	 * Refetches the first `target` rows, in the largest pages the API allows.
	 *
	 * Not one request for all of them: `perPage` is capped server-side, and a
	 * request over the cap fails validation and comes back empty - which read as
	 * "the list ended here" and left the table blank. Not the ordinary
	 * thirty-row batches either, which would be twenty round trips deep down a
	 * list.
	 *
	 * `loadMore` derives its page number from `startIndex / count`, so every
	 * call has to keep `startIndex` a multiple of `count`; stepping by the chunk
	 * size does, and the ordinary batches resume correctly afterwards.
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
			// Shown as they arrive rather than at the end: the reader watches the
			// table fill instead of watching an empty box.
			items = collected;
			if (batch.length < MAX_PER_PAGE) {
				exhausted = true;
				break;
			}
		}

		fetching = false;
	}

	/*
	 * Primed with the key the seed was fetched for, so the first run of the
	 * effect below leaves those rows alone. Without this the reset fires once on
	 * mount - `lastResetKey` starts unset, so any key differs from it - and threw
	 * away the rows the server had just sent.
	 */
	let lastResetKey: unknown = seeded === undefined ? undefined : untrack(() => initialKey);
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

	/**
	 * The first row actually on screen, which is what a restore aims at.
	 *
	 * Not `getVirtualItems()[0]`: that list starts ten rows earlier, because
	 * overscan renders a margin above the viewport, and anchoring to it put the
	 * reader a screen away from where they had been.
	 */
	/** How much of a row is hidden above the top edge of the box. */
	function hiddenAbove(box: HTMLElement, index: number): number {
		const row = box.querySelector(`[data-index="${index}"]`);
		return row ? box.getBoundingClientRect().top - row.getBoundingClientRect().top : 0;
	}

	function topRow(): { index: number | null; offset: number } {
		if (!scrollEl) return { index: null, offset: 0 };
		const top = scrollEl.scrollTop;
		const rows = get(virtualizerStore).getVirtualItems();
		// The row the top edge cuts through, and how much of it is hidden. The
		// pair is what makes a restore exact: anchoring to the first *whole* row
		// instead would throw away that remainder and land a third of a row off,
		// every time.
		const visible = rows.find((row) => row.start + row.size > top) ?? rows.at(-1);
		if (!visible) return { index: null, offset: 0 };

		// Measured off the rendered row rather than the virtualiser's own
		// coordinates: those count from the top of the scrolling content, which
		// here starts with the table head, so the difference between the two is a
		// header's height of drift on every restore.
		return { index: visible.index, offset: hiddenAbove(scrollEl, visible.index) };
	}

	$effect(() => {
		if (!scrollEl) return;
		return memory.attach(scrollEl, () => ({ count: items.length, ...topRow() }));
	});

	/**
	 * Both signals the restore has to follow.
	 *
	 * `resetKey` is in here because on mount the two effects race: a refill
	 * started first has its batch thrown away by the reset's generation bump, so
	 * the restore has to be asked again once the reset has had its turn.
	 */
	const restoreSignal = $derived({ loaded: items.length, reset: resetKey });

	/*
	 * Coming back to a virtualised list means putting the rows back before the
	 * offset means anything: row 300 cannot be scrolled to while thirty rows are
	 * loaded.
	 *
	 * Asked for in one request rather than replayed batch by batch. Ten round
	 * trips at thirty rows each is a visible second of the table filling itself
	 * in under the reader, and every one of those pages is a query the server
	 * has already answered once.
	 */
	$effect(() => {
		const loaded = restoreSignal.loaded;
		if (!scrollEl) return;
		const element = scrollEl;
		const target = Math.min(memory.wantedCount, RESTORE_LIMIT);

		// A box with no height is one nobody is looking at - a table behind a
		// breakpoint or a closed panel. Refilling it would fetch the whole list
		// to restore a position that is not on screen.
		if (loaded < target && !exhausted && element.clientHeight > 0) {
			refill(target);
			return;
		}

		// Two frames, not one: scrollToIndex moves the scroll offset, but the rows
		// it brings into view are only laid out afterwards, so the fine
		// adjustment has to measure what the next frame actually rendered.
		let anchored = false;

		return memory.applyWhenReady(element, (saved) => {
			if (saved.index === null) return true;
			// Clamped: the list can have shrunk since - a tournament reimported, a
			// user deleted - and scrolling to a row that is no longer there does
			// nothing at all rather than landing near it.
			const row = Math.min(saved.index, items.length - 1);
			if (row < 0) return false;

			if (!anchored) {
				get(virtualizerStore).scrollToIndex(row, { align: 'start' });
				anchored = true;
				return false;
			}

			// Puts back exactly as much of the anchor row as the reader had
			// already scrolled past.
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

{#if asCards && sortable.length > 0}
	<div class="mb-3 flex flex-col gap-2">
		<span class="text-xs text-muted-foreground">{m.common_sort_by()}</span>
		<div class="flex flex-wrap gap-2">
			{#each sortable as column (column.key)}
				<Button
					variant={activeSort === column.sortField ? 'primary' : 'outline'}
					size="sm"
					onclick={() => onSort?.(column.sortField!)}
				>
					{column.header}
					{#snippet trailingIcon()}
						{#if activeSort === column.sortField}
							{#if sort[0]?.direction === 'asc'}
								<ArrowUp class="size-3.5" aria-hidden="true" />
							{:else}
								<ArrowDown class="size-3.5" aria-hidden="true" />
							{/if}
						{/if}
					{/snippet}
				</Button>
			{/each}
		</div>
	</div>
{/if}

<div class="overflow-hidden rounded-lg border border-border">
	<div
		class="scrollbar-visible overflow-x-auto"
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
			<!-- Column rules as well as row rules: read across as much as down.
			 Fixed layout only once the widths have been measured; until then the
			 auto layout is what works them out - see the note on `pinned`. -->
			<table
				class="min-w-full text-left text-base [&_td:not(:last-child)]:border-r [&_td:not(:last-child)]:border-border/50 [&_th:not(:last-child)]:border-r [&_th:not(:last-child)]:border-border/50 {pinned
					? 'table-fixed'
					: 'w-full'}"
				style={pinned ? `width: ${pinned.total}px` : undefined}
			>
				<thead class="sticky top-0 border-b border-border bg-muted text-muted-foreground">
					<tr bind:this={headRow}>
						{#each columns as column, index (column.key)}
							<th
								class="px-3 py-3.5 font-medium whitespace-nowrap sm:px-4 {column.class ?? ''}"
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
										<td class="px-3 py-3.5 sm:px-4 {column.class ?? ''}"
											>{@render column.cell(row)}</td
										>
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
