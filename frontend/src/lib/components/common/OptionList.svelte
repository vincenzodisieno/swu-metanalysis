<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Search from '@lucide/svelte/icons/search';
	import { debounce } from '$lib/utils';
	import { m } from '$lib/paraglide/messages';
	import type { FilterOption } from '$lib/list-query.svelte';

	/**
	 * A list to pick from, with a search box once it is longer than a glance.
	 *
	 * The body of a filter's panel. Options the page already holds are narrowed here;
	 * a list too long to hold is asked for as the reader types.
	 */
	interface Props {
		options?: FilterOption[];
		fetch?: (search: string) => Promise<FilterOption[]>;
		selected: string[];
		multiple?: boolean;
		/** First row, for "no filter at all". */
		anyLabel?: string;
		onpick: (values: string[], option?: FilterOption) => void;
	}

	let { options = [], fetch, selected, multiple = false, anyLabel, onpick }: Props = $props();

	/** Up to here a list is read faster than it is searched. */
	const SEARCHABLE_FROM = 9;

	let search = $state('');
	let fetched = $state<FilterOption[]>([]);
	let loading = $state(false);

	/** What is already chosen and not in the answer, kept in view or it could not be undone. */
	const chosenElsewhere = $derived(
		selected
			.filter((value) => !fetched.some((option) => option.value === value))
			.map((value) => ({ value, label: value }))
	);

	const searchable = $derived(Boolean(fetch) || options.length >= SEARCHABLE_FROM);

	const shown = $derived.by(() => {
		if (fetch) return search ? fetched : [...chosenElsewhere, ...fetched];
		const needle = search.trim().toLowerCase();
		if (!needle) return options;
		return options.filter((option) => option.label.toLowerCase().includes(needle));
	});

	async function ask(text: string) {
		if (!fetch) return;
		loading = true;
		fetched = await fetch(text);
		loading = false;
	}
	const askSoon = debounce(ask, 220);

	$effect(() => {
		if (fetch) void ask('');
	});

	function pick(option: FilterOption) {
		if (!multiple) return onpick([option.value], option);
		const next = selected.includes(option.value)
			? selected.filter((value) => value !== option.value)
			: [...selected, option.value];
		onpick(next, option);
	}

	const ROW =
		'flex min-h-11 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[0.95rem] hover:bg-accent sm:min-h-9 sm:text-sm';
</script>

<div class="flex flex-col gap-1">
	{#if searchable}
		<label class="relative mb-1 block">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				aria-hidden="true"
			/>
			<input
				type="text"
				class="h-10 w-full rounded-md border border-input bg-background pr-2 pl-8 text-base outline-none placeholder:text-muted-foreground focus:border-ring sm:h-9 sm:text-sm"
				placeholder={m.filters_search()}
				aria-label={m.filters_search()}
				bind:value={search}
				oninput={() => askSoon(search)}
				autocomplete="off"
				spellcheck="false"
				data-1p-ignore
				data-lpignore="true"
			/>
		</label>
	{/if}

	{#if anyLabel && !search}
		<button type="button" class={ROW} onclick={() => onpick([])}>
			<span class="flex-1">{anyLabel}</span>
			{#if selected.length === 0}
				<Check class="size-4 shrink-0 text-primary" aria-hidden="true" />
			{/if}
		</button>
	{/if}

	{#each shown as option (option.value)}
		{@const chosen = selected.includes(option.value)}
		<button type="button" class={ROW} aria-pressed={chosen} onclick={() => pick(option)}>
			<span class="min-w-0 flex-1 {chosen ? 'font-semibold' : ''}">{option.label}</span>
			{#if chosen}
				<Check class="size-4 shrink-0 text-primary" aria-hidden="true" />
			{/if}
		</button>
	{:else}
		<p class="px-2.5 py-2 text-sm text-muted-foreground">
			{loading ? m.common_loading() : m.common_no_results()}
		</p>
	{/each}
</div>
