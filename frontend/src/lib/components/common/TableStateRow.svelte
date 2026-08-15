<script lang="ts">
	import StateMessage, { type EmptyAction, type TableRowState } from './StateMessage.svelte';

	/**
	 * The row a table shows when it has no rows to show.
	 *
	 * Both tables need the same four - loading, loading more, failed, empty -
	 * spelled with the same icon and the same wording, which is the sort of thing
	 * that stays identical only if there is one of it. The card list a phone gets
	 * instead of a table needs those four too, which is why the message itself
	 * lives in StateMessage and only the table plumbing is here.
	 */
	interface Props {
		state: TableRowState;
		colspan: number;
		/** Reserves the height the virtualiser estimated for the row it replaces. */
		height?: number;
		emptyAction?: EmptyAction;
	}

	let { state, colspan, height, emptyAction }: Props = $props();
</script>

<tr style={height === undefined ? undefined : `height: ${height}px`}>
	<td
		class="px-4 py-6 {state === 'error' ? 'text-destructive' : 'text-muted-foreground'} {state ===
		'loadingMore'
			? 'py-3 text-center text-sm'
			: ''}"
		{colspan}
	>
		<StateMessage {state} {emptyAction} />
	</td>
</tr>
