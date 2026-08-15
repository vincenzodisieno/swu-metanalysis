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
	<!-- Stretched over the padding its cell already carries, rather than being
		 the 20px of text in the middle of it: a header nobody can hit is a sort
		 nobody can reach on a phone. The negative margin keeps the row the
		 height it was. -->
	<button
		type="button"
		class="-mx-3 -my-3 inline-flex min-h-11 w-[calc(100%+1.5rem)] items-center gap-1 px-3 py-3 hover:text-foreground sm:-mx-4 sm:w-[calc(100%+2rem)] sm:px-4 {direction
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
