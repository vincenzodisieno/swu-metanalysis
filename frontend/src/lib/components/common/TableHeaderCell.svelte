<script lang="ts" generics="T">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import { m } from '$lib/paraglide/messages';
	import type { ListSort } from '$shared/list_query';
	import type { Column } from './Table.svelte';

	/**
	 * One column heading, sortable or not, for both tables.
	 *
	 * The paginated and the virtualised table draw the same head from the same
	 * `Column`; when the sort arrows lived in each of them they drifted - one
	 * gained the neutral chevron and the other did not.
	 */
	interface Props {
		column: Column<T>;
		sort: ListSort[];
		onSort?: (field: string) => void;
	}

	let { column, sort, onSort }: Props = $props();

	const direction = $derived(
		column.sortField
			? (sort.find((entry) => entry.field === column.sortField)?.direction ?? null)
			: null
	);
</script>

{#if column.sortField && onSort}
	<!-- As wide and as tall as its cell rather than the 20px of text in the middle
		 of it: a header nobody can hit is a sort nobody can reach on a phone. -->
	<button
		type="button"
		class="inline-flex h-10 w-full items-center gap-1 hover:text-foreground {column.align ===
		'right'
			? 'justify-end'
			: ''} {direction ? 'text-foreground' : ''}"
		aria-label={m.sort_by({ column: column.header })}
		onclick={() => onSort(column.sortField!)}
	>
		{column.header}
		{#if direction === 'asc'}
			<ArrowUp class="size-3.5 shrink-0" aria-hidden="true" />
		{:else if direction === 'desc'}
			<ArrowDown class="size-3.5 shrink-0" aria-hidden="true" />
		{:else}
			<ChevronsUpDown class="size-3 shrink-0 opacity-35" aria-hidden="true" />
		{/if}
	</button>
{:else}
	{column.header}
{/if}
