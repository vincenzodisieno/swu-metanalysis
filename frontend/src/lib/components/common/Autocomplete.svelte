<script lang="ts" generics="T">
	import X from '@lucide/svelte/icons/x';
	import { debounce, cn } from '$lib/utils';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		selected: T[];
		fetcher: (search: string) => Promise<T[]>;
		getId: (item: T) => number | string;
		getLabel: (item: T) => string;
		label?: string;
		placeholder?: string;
		hint?: string;
		single?: boolean;
		id?: string;
		/**
		 * For a caller that keeps its value somewhere other than a bindable prop -
		 * the filter bar holds every filter in one object, so it cannot bind a
		 * variable per control.
		 */
		onchange?: (selected: T[]) => void;
	}

	let {
		selected = $bindable([]),
		fetcher,
		getId,
		getLabel,
		label,
		placeholder,
		hint,
		single = false,
		id,
		onchange
	}: Props = $props();

	// The label was a bare span, so nothing tied it to the input: clicking it did
	// not focus the field and a screen reader announced an unlabelled combobox.
	const autoId = $props.id();
	const fieldId = $derived(id ?? autoId);

	let query = $state('');
	let options = $state<T[]>([]);
	let open = $state(false);
	let loading = $state(false);
	let activeIndex = $state(-1);
	let wrapperEl = $state<HTMLDivElement>();
	let inputEl = $state<HTMLInputElement>();

	const selectedIds = $derived(new Set(selected.map(getId)));
	const available = $derived(options.filter((option) => !selectedIds.has(getId(option))));

	/**
	 * How many chips stay in the field before the rest collapse behind a count.
	 *
	 * A multi-select on a filter bar is one cell of a grid, so an unbounded chip
	 * list pushes every control below it down the page - and on a phone four
	 * tournament types are taller than the table they filter. Two is what fits
	 * next to the input at 390px without wrapping twice.
	 */
	const MAX_CHIPS = 2;

	const chips = $derived(single ? selected : selected.slice(0, MAX_CHIPS));
	const overflow = $derived(single ? [] : selected.slice(MAX_CHIPS));
	let overflowOpen = $state(false);

	function toggleOverflow() {
		// The two panels share the space under the field, so opening one puts the
		// other away rather than stacking them.
		overflowOpen = !overflowOpen;
		if (overflowOpen) open = false;
	}

	async function runFetch(search: string) {
		loading = true;
		try {
			options = await fetcher(search);
		} finally {
			loading = false;
		}
	}

	const debouncedFetch = debounce((search: string) => runFetch(search), 250);

	function onInput(value: string) {
		query = value;
		open = true;
		overflowOpen = false;
		activeIndex = -1;
		debouncedFetch(value);
	}

	async function onFocus() {
		open = true;
		overflowOpen = false;
		if (options.length === 0) await runFetch(query);
	}

	function add(item: T) {
		selected = single ? [item] : [...selected, item];
		onchange?.(selected);
		query = '';
		activeIndex = -1;
		if (single) {
			open = false;
			return;
		}
		// Picking one value of several is rarely the last thing the reader wants,
		// so the list stays open - and the focus goes back to the input, which the
		// click had left on an option button that is now gone from the list.
		runFetch('');
		inputEl?.focus();
	}

	function remove(item: T) {
		const id = getId(item);
		selected = selected.filter((current) => getId(current) !== id);
		if (overflow.length === 0) overflowOpen = false;
		onchange?.(selected);
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			open = true;
			activeIndex = Math.min(activeIndex + 1, available.length - 1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			activeIndex = Math.max(activeIndex - 1, 0);
		} else if (event.key === 'Enter') {
			if (activeIndex >= 0 && available[activeIndex]) {
				event.preventDefault();
				add(available[activeIndex]);
			}
		} else if (event.key === 'Escape') {
			open = false;
		} else if (event.key === 'Backspace' && query === '' && selected.length > 0) {
			remove(selected[selected.length - 1]);
		}
	}

	function onWindowClick(event: MouseEvent) {
		const target = event.target as Node;
		// Picking an option takes it out of the list, so by the time the click
		// reaches the window its target is a detached node - which is inside no
		// wrapper, and closed the list on every mouse pick.
		if (!target.isConnected) return;
		if (wrapperEl && wrapperEl.contains(target)) return;
		open = false;
		overflowOpen = false;
	}
</script>

<svelte:window onclick={onWindowClick} />

{#snippet chip(item: T)}
	<span
		class="inline-flex max-w-full items-center gap-1 rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
	>
		<span class="truncate">{getLabel(item)}</span>
		<button
			type="button"
			class="shrink-0 text-muted-foreground hover:text-foreground"
			onclick={() => remove(item)}
			aria-label={m.common_remove()}
		>
			<X class="size-3" aria-hidden="true" />
		</button>
	</span>
{/snippet}

<div class="flex flex-col gap-1.5" bind:this={wrapperEl}>
	{#if label}
		<label for={fieldId} class="text-sm font-medium text-foreground">{label}</label>
	{/if}
	<div class="relative">
		<div
			class={cn(
				'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5',
				'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring'
			)}
		>
			{#each chips as item (getId(item))}
				{@render chip(item)}
			{/each}
			{#if overflow.length > 0}
				<button
					type="button"
					class="shrink-0 rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground tabular-nums hover:bg-accent"
					onclick={toggleOverflow}
					aria-expanded={overflowOpen}
					aria-label={m.autocomplete_show_selected()}
				>
					{m.common_more_count({ count: overflow.length })}
				</button>
			{/if}
			<!-- This box already has a list of answers under it, fetched from the
				 data the reader is filtering. A browser guessing "Country" from the
				 label and offering an address on top of that list covers it with
				 values no filter can take; the password managers are told the same,
				 by the flags each of them reads. `name` is left off deliberately -
				 Chrome's heuristics key on it as much as on the label. -->
			<input
				id={fieldId}
				bind:this={inputEl}
				class="min-w-24 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
				{placeholder}
				value={query}
				autocomplete="off"
				autocorrect="off"
				autocapitalize="none"
				spellcheck="false"
				data-1p-ignore
				data-lpignore="true"
				data-form-type="other"
				oninput={(event) => onInput(event.currentTarget.value)}
				onfocus={onFocus}
				onkeydown={onKeydown}
			/>
		</div>

		{#if open}
			<div
				class="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg"
			>
				{#if loading}
					<p class="px-2 py-1.5 text-sm text-muted-foreground">{m.common_loading()}</p>
				{:else if available.length === 0}
					<p class="px-2 py-1.5 text-sm text-muted-foreground">{m.common_no_results()}</p>
				{:else}
					{#each available as item, index (getId(item))}
						<button
							type="button"
							class={cn(
								'flex w-full items-center rounded px-2 py-1.5 text-left text-sm hover:bg-accent',
								index === activeIndex && 'bg-accent'
							)}
							onclick={() => add(item)}
							onmousemove={() => (activeIndex = index)}
						>
							{getLabel(item)}
						</button>
					{/each}
				{/if}
			</div>
		{/if}

		{#if overflowOpen}
			<div
				class="absolute z-20 mt-1 flex max-h-56 w-full flex-wrap gap-1.5 overflow-y-auto rounded-md border border-border bg-popover p-2 text-popover-foreground shadow-lg"
			>
				{#each overflow as item (getId(item))}
					{@render chip(item)}
				{/each}
			</div>
		{/if}
	</div>
	{#if hint}
		<p class="text-sm text-muted-foreground">{hint}</p>
	{/if}
</div>
