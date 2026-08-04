<script lang="ts" generics="T">
	import Inbox from '@lucide/svelte/icons/inbox';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Search from '@lucide/svelte/icons/search';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { get } from 'svelte/store';
	import { m } from '$lib/paraglide/messages';
	import { debounce } from '$lib/utils';
	import Input from './Input.svelte';
	import FilterChips, { type FilterModifier } from './FilterChips.svelte';
	import type { Column, FilterDef } from './Table.svelte';

	interface Props {
		columns: Column<T>[];
		loadMore: (startIndex: number, count: number) => Promise<T[]> | T[];
		resetKey?: unknown;
		error?: boolean;
		filters?: FilterDef[];
		/** Saved filter templates shown as toggle chips above the table. */
		modifiers?: FilterModifier[];
		filterValues?: Record<string, string>;
		onFilterChange?: (values: Record<string, string>) => void;
		pageSize?: number;
		rowHeight?: number;
		maxHeight?: string;
	}

	let {
		columns,
		loadMore,
		resetKey = undefined,
		error = false,
		filters = [],
		modifiers = [],
		filterValues = {},
		onFilterChange,
		pageSize = 30,
		rowHeight = 44,
		maxHeight = '32rem'
	}: Props = $props();

	let items = $state<T[]>([]);
	let exhausted = $state(false);
	let fetching = $state(false);
	let scrollEl = $state<HTMLDivElement>();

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
									<td class="px-4 py-3 {column.class ?? ''}">{@render column.cell(row)}</td>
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
