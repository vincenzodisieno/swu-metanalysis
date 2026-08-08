<script lang="ts" module>
	export type TableRowState = 'loading' | 'loadingMore' | 'error' | 'empty';
</script>

<script lang="ts">
	import Inbox from '@lucide/svelte/icons/inbox';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { m } from '$lib/paraglide/messages';

	/**
	 * The row a table shows when it has no rows to show.
	 *
	 * Both tables need the same four - loading, loading more, failed, empty -
	 * spelled with the same icon and the same wording, which is the sort of thing
	 * that stays identical only if there is one of it.
	 */
	interface Props {
		state: TableRowState;
		colspan: number;
		/** Reserves the height the virtualiser estimated for the row it replaces. */
		height?: number;
	}

	let { state, colspan, height }: Props = $props();
</script>

<tr style={height === undefined ? undefined : `height: ${height}px`}>
	<td
		class="px-4 py-6 {state === 'error' ? 'text-destructive' : 'text-muted-foreground'} {state ===
		'loadingMore'
			? 'py-3 text-center text-sm'
			: ''}"
		{colspan}
	>
		<span
			class="flex items-center gap-2 {state === 'loadingMore' ? 'justify-center' : ''}"
			role={state === 'error' ? 'alert' : undefined}
		>
			{#if state === 'error'}
				<TriangleAlert class="size-4" aria-hidden="true" />
				{m.common_error_loading()}
			{:else if state === 'empty'}
				<Inbox class="size-4" aria-hidden="true" />
				{m.common_no_results()}
			{:else}
				<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
				{state === 'loadingMore' ? m.common_loading_more() : m.common_loading()}
			{/if}
		</span>
	</td>
</tr>
