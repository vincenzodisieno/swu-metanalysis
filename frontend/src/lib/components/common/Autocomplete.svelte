<script lang="ts" generics="T">
	import { debounce, cn } from '$lib/utils';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		/** Currently selected items (bindable). */
		selected: T[];
		/**
		 * Async source. Called with the current query - return the matching
		 * items. Invoked once with '' on first focus to seed the initial list
		 * (the backend caps it, e.g. 20), then again (debounced) on each
		 * keystroke so filtering happens server-side.
		 */
		fetcher: (search: string) => Promise<T[]>;
		getId: (item: T) => number | string;
		getLabel: (item: T) => string;
		label?: string;
		placeholder?: string;
		hint?: string;
	}

	let {
		selected = $bindable([]),
		fetcher,
		getId,
		getLabel,
		label,
		placeholder,
		hint
	}: Props = $props();

	let query = $state('');
	let options = $state<T[]>([]);
	let open = $state(false);
	let loading = $state(false);
	let activeIndex = $state(-1);
	let wrapperEl = $state<HTMLDivElement>();

	const selectedIds = $derived(new Set(selected.map(getId)));
	const available = $derived(options.filter((option) => !selectedIds.has(getId(option))));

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
		activeIndex = -1;
		debouncedFetch(value);
	}

	async function onFocus() {
		open = true;
		if (options.length === 0) await runFetch(query);
	}

	function add(item: T) {
		selected = [...selected, item];
		query = '';
		activeIndex = -1;
		runFetch('');
	}

	function remove(item: T) {
		const id = getId(item);
		selected = selected.filter((current) => getId(current) !== id);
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
		if (open && wrapperEl && !wrapperEl.contains(event.target as Node)) open = false;
	}
</script>

<svelte:window onclick={onWindowClick} />

<div class="flex flex-col gap-1.5" bind:this={wrapperEl}>
	{#if label}
		<span class="text-sm font-medium text-foreground">{label}</span>
	{/if}
	<div class="relative">
		<div
			class={cn(
				'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5',
				'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring'
			)}
		>
			{#each selected as item (getId(item))}
				<span
					class="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
				>
					{getLabel(item)}
					<button
						type="button"
						class="text-muted-foreground hover:text-foreground"
						onclick={() => remove(item)}
						aria-label={m.common_remove()}
					>
						&times;
					</button>
				</span>
			{/each}
			<input
				class="min-w-24 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
				{placeholder}
				value={query}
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
	</div>
	{#if hint}
		<p class="text-sm text-muted-foreground">{hint}</p>
	{/if}
</div>
