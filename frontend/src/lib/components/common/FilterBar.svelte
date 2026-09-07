<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FilterIcon from '@lucide/svelte/icons/filter';
	import X from '@lucide/svelte/icons/x';
	import Autocomplete from './Autocomplete.svelte';
	import Button from './Button.svelte';
	import DateRangePicker from './DateRangePicker.svelte';
	import Input from './Input.svelte';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import type {
		FilterDescriptor,
		PeriodOption,
		FilterOption,
		ListQueryState
	} from '$lib/list-query.svelte';

	/**
	 * A list page's filters, rendered from what the page declares.
	 *
	 * The page owns the descriptors and the state; this only knows how to draw a
	 * control per kind and write the result back. Adding a filter to a page is a
	 * line in its descriptor array - there is nothing to add here unless the kind
	 * of control is new.
	 */
	interface Props {
		filters: FilterDescriptor[];
		query: ListQueryState;
	}

	let { filters, query }: Props = $props();

	/**
	 * Counted over the descriptors, not over the whole query: a page can hold
	 * filters it does not draw - the player list narrows by the stored set and
	 * format while showing only a name box - and counting those said "Filters (4)"
	 * above a bar with one control in it.
	 */
	const applied = $derived(
		new Set(
			filters
				.filter((descriptor) => query.valueOf(descriptor.field) !== undefined)
				.map((descriptor) => descriptor.field)
		).size
	);

	/**
	 * Collapsed until the reader asks for it: a filter bar is a control panel,
	 * not content, and on a phone an open one is a screenful of inputs between
	 * the heading and the table that was the point of the page. Opening it is
	 * one tap; the count on the toggle says whether anything is applied without
	 * unfolding it.
	 *
	 * Once opened it stays open, including while a control is being used - the
	 * bar cannot fold away under the hand that is filtering with it.
	 */
	let open = $state(false);
	let barEl = $state<HTMLElement>();

	/**
	 * Folding the bar back up puts the reader at the top of it - but only when
	 * folding it would otherwise leave them below it.
	 *
	 * Open, the panel is most of a phone screen: on the decklist page it pushed
	 * the results a full viewport down, so closing it again left the reader
	 * scrolled to whatever happened to be under their thumb rather than to the
	 * rows they had just filtered for.
	 *
	 * Scrolling unconditionally solved that and created another: on a screen
	 * where the whole bar is already visible - a desktop dashboard, where
	 * opening the panel moves nothing off screen - every open and close jumped
	 * the page for no reason the reader could see.
	 */
	function collapse() {
		const above = (barEl?.getBoundingClientRect().top ?? 0) < 0;
		open = false;
		if (above) barEl?.scrollIntoView({ block: 'start', behavior: 'smooth' });
	}

	/** Autocomplete works in objects; the query holds the plain values. */
	function selectedOf(descriptor: FilterDescriptor & { type: 'autocomplete' }): FilterOption[] {
		const value = query.valueOf(descriptor.field);
		if (value === undefined) return [];
		const values = Array.isArray(value) ? value.map(String) : [String(value)];
		return values.map(
			(item) =>
				descriptor.options?.find((option) => option.value === item) ?? { value: item, label: item }
		);
	}

	/** Everything the changed filter invalidates; see `clears`. */
	function cascade(descriptor: FilterDescriptor) {
		for (const field of descriptor.clears ?? []) query.clear(field);
	}

	function commitAutocomplete(
		descriptor: FilterDescriptor & { type: 'autocomplete' },
		selected: FilterOption[]
	) {
		cascade(descriptor);
		if (descriptor.multiple) {
			query.set(
				descriptor.field,
				'in',
				selected.map((option) => option.value)
			);
			return;
		}
		query.set(descriptor.field, 'eq', selected[0]?.value ?? null);
	}

	/** Local when the page handed over the whole list, remote when it did not. */
	function fetcher(descriptor: FilterDescriptor & { type: 'autocomplete' }) {
		return async (search: string) => {
			if (descriptor.fetch) return descriptor.fetch(search);
			const needle = search.trim().toLowerCase();
			const options = descriptor.options ?? [];
			return needle === ''
				? options
				: options.filter((option) => option.label.toLowerCase().includes(needle));
		};
	}

	/** Same reason as `applied`: clearing the bar cannot drop a filter it hides. */
	function clearShown() {
		for (const descriptor of filters) query.clear(descriptor.field);
	}

	const keyOf = (descriptor: FilterDescriptor) => descriptor.key ?? descriptor.field;

	/**
	 * The period whose bounds are exactly what the date filter holds.
	 *
	 * Matched on the dates rather than remembered, so a range typed by hand shows
	 * as a range and the same range picked from the list shows as the period. The
	 * stored scope keeps dates either way, which is what makes an old saved scope
	 * still mean the same days after a change's date is corrected.
	 */
	function periodOf(descriptor: FilterDescriptor & { type: 'period' }): PeriodOption[] {
		const from = dateBound(descriptor.field, 0);
		const to = dateBound(descriptor.field, 1);
		if (!from) return [];

		/*
		 * A running period is stored as a lower bound alone, so there is no upper
		 * one to match it on - which is the whole point: an upper bound written
		 * down today is a wrong answer next weekend. Matched on where it starts,
		 * because two periods of one format cannot start on the same day.
		 */
		if (!to) {
			const running = descriptor.options.find((option) => option.open && option.from === from);
			return running ? [running] : [];
		}

		const match = descriptor.options.find(
			(option) => !option.open && option.from === from && option.to === to
		);
		return match ? [match] : [];
	}

	function commitPeriod(descriptor: FilterDescriptor & { type: 'period' }, chosen: PeriodOption[]) {
		cascade(descriptor);
		const one = chosen.at(-1);
		if (!one) return query.clear(descriptor.field);

		/*
		 * The current period has no end, so it is stored without one.
		 *
		 * Written as a closed range it froze on the day it was chosen: the upper
		 * bound was the last event then on record, the scope is remembered between
		 * visits, and a week later the reader was still being shown the fortnight
		 * they had picked - missing every tournament played since, with nothing on
		 * screen to say so.
		 */
		if (one.open) return query.set(descriptor.field, 'gte', one.from);
		query.set(descriptor.field, 'between', [one.from, one.to]);
	}

	/**
	 * What each applied filter is set to, spelled out on the folded bar.
	 *
	 * "Filters (2)" says that something is narrowing the numbers without saying
	 * what, and on a phone the bar is folded by default - so the reader of a
	 * meta table has no way of knowing it covers one set and one format unless
	 * they open the panel and read every control. Every page starts with that
	 * scope applied, which makes it the case that matters rather than the edge
	 * one.
	 */
	function describe(descriptor: FilterDescriptor): string | null {
		const value = query.valueOf(descriptor.field);
		if (value === undefined) return null;

		if (descriptor.type === 'period') {
			return periodOf(descriptor)[0]?.label ?? null;
		}

		if (descriptor.type === 'dateRange') {
			const from = dateBound(descriptor.field, 0);
			const to = dateBound(descriptor.field, 1);
			if (from && to) return `${formatDate(from)} - ${formatDate(to)}`;
			if (from) return m.filters_chip_from({ date: formatDate(from) });
			if (to) return m.filters_chip_to({ date: formatDate(to) });
			return null;
		}

		const values = (Array.isArray(value) ? value : [value]).map(String);
		if (descriptor.type === 'text') return values.join(', ');

		return values
			.map((item) => descriptor.options?.find((option) => option.value === item)?.label ?? item)
			.join(', ');
	}

	/**
	 * A period picker with nothing to offer is not shown at all.
	 *
	 * Until a format and a set are chosen there are no segments to pick between,
	 * and a set nobody banned anything inside has exactly one - which is the set
	 * itself, and offering it would be offering the filter already applied.
	 */
	const shown = $derived(
		filters.filter((descriptor) => descriptor.type !== 'period' || descriptor.options.length > 0)
	);

	/**
	 * One chip per field, not per control.
	 *
	 * The period picker and the date range write the same `date` filter, so a
	 * period picked from the list described itself twice - and the two chips
	 * carried the same key, which is a hard error in a keyed block: the render
	 * threw and the page stopped responding to anything. The first descriptor
	 * that can describe the value wins, which is the period, and the range only
	 * speaks for a span no period matches.
	 */
	const chips = $derived.by(() => {
		const out: { descriptor: FilterDescriptor; text: string }[] = [];
		for (const descriptor of filters) {
			if (out.some((chip) => chip.descriptor.field === descriptor.field)) continue;
			const text = describe(descriptor);
			if (text === null) continue;
			out.push({ descriptor, text });
		}
		return out;
	});

	/**
	 * A one-sided range is stored as gte or lte with a bare string, so reading
	 * only the two-element array left the picker looking empty while the filter
	 * was applied - and the next edit then wrote a range the reader had not asked
	 * for, because the bound that was already there had not been read back.
	 */
	function dateBound(field: string, index: 0 | 1): string | undefined {
		const filter = query.filters.find((candidate) => candidate.field === field);
		if (!filter) return undefined;
		if (Array.isArray(filter.value)) return filter.value[index] as string | undefined;
		if (filter.operator === 'gte') return index === 0 ? String(filter.value) : undefined;
		if (filter.operator === 'lte') return index === 1 ? String(filter.value) : undefined;
		return undefined;
	}

	function commitDate(field: string, from?: string, to?: string) {
		// Half a range is still a bound worth applying, so an open end becomes a
		// one-sided comparison rather than being thrown away until both are set.
		if (from && to) query.set(field, 'between', [from, to]);
		else if (from) query.set(field, 'gte', from);
		else if (to) query.set(field, 'lte', to);
		else query.clear(field);
	}
</script>

<div
	bind:this={barEl}
	class="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:p-4"
>
	<!-- Toggle, chips and the clear button on one line, wrapping only when they
		 genuinely do not fit: folded - which is how every page opens - the bar is
		 chrome, and two half-empty rows of it above the content is a band of
		 nothing across the top of every page in the app. -->
	<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
		<!-- min-h-11: the row of text this used to be measured 20px, under half
			 of what a thumb can reliably hit, and it is the control that stands
			 between a phone reader and every filter on the page. -->
		<button
			type="button"
			class="flex min-h-11 items-center gap-2 rounded text-sm font-medium text-muted-foreground hover:text-foreground"
			aria-expanded={open}
			aria-controls="filter-bar-controls"
			onclick={() => (open ? collapse() : (open = true))}
		>
			<FilterIcon class="size-4 shrink-0" aria-hidden="true" />
			{m.filters_title()}
			{#if applied > 0}
				<span class="tabular-nums">({applied})</span>
			{/if}
			{#if open}
				<ChevronDown class="size-4 shrink-0" aria-hidden="true" />
			{:else}
				<ChevronRight class="size-4 shrink-0" aria-hidden="true" />
			{/if}
		</button>
		<!-- Only while the panel is folded: open, every one of these is visible as
			 the control it came from, and printing both says the same thing twice. -->
		{#if !open && chips.length > 0}
			{#each chips as chip (chip.descriptor.field)}
				<button
					type="button"
					class="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
					aria-label={m.filters_remove({ filter: chip.descriptor.label })}
					onclick={() => query.clear(chip.descriptor.field)}
				>
					<span class="font-medium text-foreground">{chip.descriptor.label}</span>
					<span class="truncate">{chip.text}</span>
					<X class="size-3.5 shrink-0" aria-hidden="true" />
				</button>
			{/each}
		{/if}

		{#if applied > 0}
			<div class="ml-auto">
				<Button variant="ghost" size="sm" onclick={clearShown}>
					{#snippet leadingIcon()}
						<X class="size-4" aria-hidden="true" />
					{/snippet}
					{m.filters_clear()}
				</Button>
			</div>
		{/if}
	</div>

	<!-- One column on a phone, and never a fixed width: a filter control that
		 outgrows a 390px viewport is what puts a horizontal scrollbar on a page
		 that has no wide content of its own. -->
	<div
		id="filter-bar-controls"
		class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
		class:hidden={!open}
	>
		{#each shown as descriptor (keyOf(descriptor))}
			<div class="flex min-w-0 flex-col gap-1">
				{#if descriptor.type === 'autocomplete'}
					{@const selected = selectedOf(descriptor)}
					<Autocomplete
						label={descriptor.label}
						placeholder={m.filters_search()}
						single={!descriptor.multiple}
						{selected}
						fetcher={fetcher(descriptor)}
						getId={(option: FilterOption) => option.value}
						getLabel={(option: FilterOption) => option.label}
						onchange={(next: FilterOption[]) => commitAutocomplete(descriptor, next)}
					/>
				{:else if descriptor.type === 'period'}
					<!-- The same control as any other picker: the list is short but it
						 grows with every set and every ban, and reading a period out of a
						 flat list of them is already work. -->
					<Autocomplete
						label={descriptor.label}
						placeholder={m.filters_search()}
						single
						selected={periodOf(descriptor)}
						fetcher={async (search: string) => {
							const needle = search.trim().toLowerCase();
							return needle === ''
								? descriptor.options
								: descriptor.options.filter((option) =>
										option.label.toLowerCase().includes(needle)
									);
						}}
						getId={(option: PeriodOption) => option.value}
						getLabel={(option: PeriodOption) => option.label}
						onchange={(next: PeriodOption[]) => commitPeriod(descriptor, next)}
					/>
				{:else if descriptor.type === 'dateRange'}
					<DateRangePicker
						label={descriptor.label}
						from={dateBound(descriptor.field, 0)}
						to={dateBound(descriptor.field, 1)}
						onchange={(from?: string, to?: string) => commitDate(descriptor.field, from, to)}
					/>
				{:else}
					{@const value = query.valueOf(descriptor.field)}
					<Input
						label={descriptor.label}
						value={value === undefined ? '' : String(value)}
						placeholder={m.filters_search()}
						oninput={(event: Event) =>
							query.set(
								descriptor.field,
								'contains',
								(event.currentTarget as HTMLInputElement).value
							)}
					/>
				{/if}
			</div>
		{/each}
	</div>

	<!-- Phones only, and only while the panel is open. The filters apply as they
		 are set, so this commits nothing - it is the way back to the rows, which
		 an open panel has pushed off the bottom of the screen. A mouse has the
		 scroll wheel for that; a thumb has a full viewport to travel. -->
	{#if open}
		<div class="sm:hidden">
			<Button variant="outline" fullWidth onclick={collapse}>{m.filters_show_results()}</Button>
		</div>
	{/if}
</div>
