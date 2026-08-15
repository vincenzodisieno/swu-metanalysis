<script lang="ts" module>
	export type TableRowState = 'loading' | 'loadingMore' | 'error' | 'empty';

	/**
	 * What a list offers when it comes back empty *because of the filters*.
	 *
	 * An empty table and a table filtered down to nothing look identical, and on
	 * the pages that start with a set and a format already applied the second is
	 * far more likely than the first - so the message says which one happened
	 * and hands over the way out of it.
	 */
	export interface EmptyAction {
		label: string;
		onclick: () => void;
	}
</script>

<script lang="ts">
	import Inbox from '@lucide/svelte/icons/inbox';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { m } from '$lib/paraglide/messages';
	import Button from './Button.svelte';

	interface Props {
		state: TableRowState;
		emptyAction?: EmptyAction;
	}

	let { state, emptyAction }: Props = $props();
</script>

<span
	class="flex flex-wrap items-center gap-2 {state === 'loadingMore' ? 'justify-center' : ''}"
	role={state === 'error' ? 'alert' : undefined}
>
	{#if state === 'error'}
		<TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
		{m.common_error_loading()}
	{:else if state === 'empty'}
		<Inbox class="size-4 shrink-0" aria-hidden="true" />
		{emptyAction ? m.common_no_results_filtered() : m.common_no_results()}
		{#if emptyAction}
			<Button variant="outline" size="sm" onclick={emptyAction.onclick}>{emptyAction.label}</Button>
		{/if}
	{:else}
		<LoaderCircle class="size-4 shrink-0 animate-spin" aria-hidden="true" />
		{state === 'loadingMore' ? m.common_loading_more() : m.common_loading()}
	{/if}
</span>
