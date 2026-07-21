<script lang="ts" generics="T">
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { get } from 'svelte/store';
	import { m } from '$lib/paraglide/messages';
	import type { Column } from './Table.svelte';

	interface Props {
		columns: Column<T>[];
		/**
		 * Called whenever the virtualizer scrolls close to the last loaded
		 * row. Return the next batch - as many or as few as you want. Keep
		 * returning non-empty batches and the list scrolls forever; return an
		 * empty array to signal the end.
		 */
		loadMore: (startIndex: number, count: number) => Promise<T[]> | T[];
		pageSize?: number;
		rowHeight?: number;
		maxHeight?: string;
	}

	let { columns, loadMore, pageSize = 30, rowHeight = 44, maxHeight = '24rem' }: Props = $props();

	let items = $state<T[]>([]);
	let exhausted = $state(false);
	let fetching = $state(false);
	let scrollEl = $state<HTMLDivElement>();

	const virtualizerStore = createVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: 1,
		getScrollElement: () => scrollEl ?? null,
		estimateSize: () => rowHeight,
		overscan: 10
	});

	function measureRow(node: HTMLTableRowElement) {
		get(virtualizerStore).measureElement(node);
	}

	async function fetchNextBatch() {
		if (fetching || exhausted) return;
		fetching = true;
		const startIndex = items.length;
		const batch = await loadMore(startIndex, pageSize);
		if (batch.length === 0) exhausted = true;
		items = [...items, ...batch];
		fetching = false;
	}

	$effect(() => {
		// Uses get() rather than the auto-subscribing $virtualizerStore here:
		// setOptions() makes the virtualizer notify its store, and this
		// effect would otherwise be subscribed to that same notification -
		// reading and writing the same store in one effect is a sync loop.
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

<div class="overflow-hidden rounded-lg border border-border">
	<div
		class="overflow-x-auto"
		style="max-height: {maxHeight}; overflow-y: auto;"
		bind:this={scrollEl}
	>
		<table class="w-full text-left text-sm">
			<thead class="sticky top-0 border-b border-border bg-muted text-muted-foreground">
				<tr>
					{#each columns as column (column.key)}
						<th class="px-4 py-3 font-medium {column.class ?? ''}">{column.header}</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-border">
				{#if items.length === 0 && fetching}
					<tr
						><td class="px-4 py-6 text-muted-foreground" colspan={columns.length}
							>{m.common_loading()}</td
						></tr
					>
				{:else if items.length === 0}
					<tr
						><td class="px-4 py-6 text-muted-foreground" colspan={columns.length}
							>{m.common_no_results()}</td
						></tr
					>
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
									<td class="px-4 py-3 {column.class ?? ''}">{@render column.cell(row)}</td>
								{/each}
							</tr>
						{:else}
							<tr style="height: {rowHeight}px"
								><td
									class="px-4 py-3 text-center text-sm text-muted-foreground"
									colspan={columns.length}>{m.common_loading_more()}</td
								></tr
							>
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
