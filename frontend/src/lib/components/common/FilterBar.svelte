<script lang="ts">
	import type { Snippet } from 'svelte';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import OptionList from './OptionList.svelte';
	import Popover from './Popover.svelte';
	import WhenPicker from './WhenPicker.svelte';
	import { m } from '$lib/paraglide/messages';
	import { track } from '$lib/usage';
	import { formatDate } from '$lib/utils';
	import {
		dateBounds,
		type FilterDescriptor,
		type FilterOption,
		type ListQueryState,
		type PeriodOption
	} from '$lib/list-query.svelte';

	/**
	 * What the page is looking at, on one line that stays in reach.
	 *
	 * Every figure in the app depends on a format, a set and a stretch of time, so
	 * those three are always written out and each is one tap from being changed. It
	 * used to be a box with a "Filters (2)" button: the scope of the numbers was
	 * behind a click, and changing it meant scrolling back to the top of the page.
	 *
	 * The page owns the descriptors and the state; this only draws a control per kind
	 * and writes the answer back.
	 */
	interface Props {
		filters: FilterDescriptor[];
		query: ListQueryState;
		/** Whether the periods should say how many decks they hold; off outside the meta. */
		windows?: boolean;
		/** What the scope amounts to - a sample size, a coverage note. */
		aside?: Snippet;
		/** Inside a panel instead of along the top of the page: two scopes side by side. */
		inline?: boolean;
	}

	let { filters, query, windows = false, aside, inline = false }: Props = $props();

	type Choice = FilterDescriptor & { type: 'autocomplete' };
	type Text = FilterDescriptor & { type: 'text' };

	const isChoice = (descriptor: FilterDescriptor): descriptor is Choice =>
		descriptor.type === 'autocomplete';

	const texts = $derived(
		filters.filter((descriptor): descriptor is Text => descriptor.type === 'text')
	);

	/** Two descriptors write a date - the periods and the free range - and are one control. */
	const when = $derived.by(() => {
		const dated = filters.filter(
			(descriptor) => descriptor.type === 'period' || descriptor.type === 'dateRange'
		);
		if (dated.length === 0) return null;
		const periods = dated.find((descriptor) => descriptor.type === 'period');
		return {
			field: dated[0].field,
			label: dated[0].label,
			periods: (periods?.options ?? []) as PeriodOption[]
		};
	});

	const applied = (descriptor: FilterDescriptor) => query.valueOf(descriptor.field) !== undefined;

	const choices = $derived(filters.filter(isChoice));
	/** A short bar has nothing to gain from hiding two of its three controls. */
	const FEW = 3;
	const shown = $derived(
		choices.length <= FEW
			? choices
			: choices.filter((descriptor) => descriptor.pinned || applied(descriptor))
	);
	const waiting = $derived(choices.filter((descriptor) => !shown.includes(descriptor)));

	function valuesOf(descriptor: Choice): string[] {
		const value = query.valueOf(descriptor.field);
		if (value === undefined) return [];
		return (Array.isArray(value) ? value : [value]).map(String);
	}

	/** Labels of options that came from a search, which the descriptor does not hold. */
	let picked = $state<Record<string, string>>({});

	function describe(descriptor: Choice): string {
		const labels = valuesOf(descriptor).map(
			(value) =>
				descriptor.options?.find((option) => option.value === value)?.label ??
				picked[`${descriptor.field}:${value}`] ??
				value
		);
		if (labels.length === 0) return descriptor.anyLabel ?? descriptor.label;
		return descriptor.chip ? descriptor.chip(labels.join(' + ')) : labels.join(', ');
	}

	function choose(descriptor: Choice, values: string[], option?: FilterOption) {
		track('filter', { detail: descriptor.field });
		// Changing the format leaves a set that may not exist under it.
		for (const field of descriptor.clears ?? []) query.clear(field);
		if (option) picked[`${descriptor.field}:${option.value}`] = option.label;
		if (descriptor.multiple) query.set(descriptor.field, 'in', values);
		else query.set(descriptor.field, 'eq', values[0] ?? null);
	}

	const whenLabel = $derived.by(() => {
		if (!when) return '';
		const { from, to } = dateBounds(query, when.field);
		if (!from && !to) return m.when_everything();

		const period = when.periods.find(
			(option) => option.from === from && (option.open ? !to : option.to === to)
		);
		if (period) return period.label;
		if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
		return from
			? m.filters_chip_from({ date: formatDate(from) })
			: m.filters_chip_to({ date: formatDate(to) });
	});

	/** Which waiting filter the "more" panel is showing the options of. */
	let choosing = $state<string | null>(null);
	const choosingFilter = $derived(waiting.find((descriptor) => descriptor.field === choosing));

	/*
	 * How much of the window the bar covers while it is stuck, so that a table told
	 * to fill what is left of the screen does not end up under it.
	 */
	let barHeight = $state(0);
	$effect(() => {
		if (inline) return;
		document.documentElement.style.setProperty('--page-bar', `${barHeight}px`);
		return () => document.documentElement.style.removeProperty('--page-bar');
	});

	const PILL =
		'inline-flex h-10 max-w-[17rem] shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium whitespace-nowrap transition-colors hover:border-muted-foreground/50 sm:h-9';
</script>

{#snippet textBox(descriptor: Text)}
	{@const value = query.valueOf(descriptor.field)}
	<label class="relative block w-full sm:w-64">
		<Search
			class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
			aria-hidden="true"
		/>
		<input
			type="search"
			class="h-10 w-full rounded-md border border-border bg-card pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus:border-ring sm:h-9 sm:text-sm"
			placeholder={descriptor.label}
			aria-label={descriptor.label}
			value={value === undefined ? '' : String(value)}
			oninput={(event) => query.set(descriptor.field, 'contains', event.currentTarget.value)}
			autocomplete="off"
			data-1p-ignore
			data-lpignore="true"
		/>
	</label>
{/snippet}

{#snippet choicePill(descriptor: Choice)}
	{@const on = applied(descriptor)}
	<!-- Two buttons that read as one, so the border answers to the pointer on either. -->
	<span class="group/pill inline-flex shrink-0 items-center">
		<Popover title={descriptor.label}>
			{#snippet trigger({ open, toggle })}
				<button
					type="button"
					class="{PILL} {on ? '' : 'text-muted-foreground'} {on && !descriptor.pinned
						? 'rounded-r-none border-r-0 pr-2 group-hover/pill:border-muted-foreground/50'
						: ''}"
					aria-expanded={open}
					aria-label="{descriptor.label}: {describe(descriptor)}"
					onclick={toggle}
				>
					<span class="truncate">{describe(descriptor)}</span>
					<ChevronDown class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
				</button>
			{/snippet}
			{#snippet children({ close })}
				<OptionList
					options={descriptor.options}
					fetch={descriptor.fetch}
					multiple={descriptor.multiple}
					selected={valuesOf(descriptor)}
					anyLabel={descriptor.anyLabel ?? m.filter_any()}
					onpick={(values, option) => {
						choose(descriptor, values, option);
						if (!descriptor.multiple) close();
					}}
				/>
			{/snippet}
		</Popover>
		{#if on && !descriptor.pinned}
			<button
				type="button"
				class="flex h-10 w-9 items-center justify-center rounded-r-md border border-l-0 border-border bg-card text-muted-foreground transition-colors group-hover/pill:border-muted-foreground/50 hover:text-foreground sm:h-9 sm:w-8"
				aria-label={m.filters_remove({ filter: descriptor.label })}
				onclick={() => query.clear(descriptor.field)}
			>
				<X class="size-3.5" aria-hidden="true" />
			</button>
		{/if}
	</span>
{/snippet}

<div
	bind:offsetHeight={barHeight}
	class="flex min-w-0 flex-col gap-2 {inline
		? ''
		: 'sticky top-[var(--app-top-inset)] z-20 -mx-4 border-b border-border bg-background px-4 py-2 sm:-mx-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between'}"
>
	<div class="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
		{#each texts as descriptor (descriptor.key ?? descriptor.field)}
			{@render textBox(descriptor)}
		{/each}

		{#if choices.length > 0 || when}
			<!-- One line that scrolls rather than three that wrap: the bar is chrome, and
				 on a phone it stays on screen for as long as the page does. -->
			<div
				class="flex min-w-0 [scrollbar-width:none] items-center gap-2 overflow-x-auto sm:flex-wrap [&::-webkit-scrollbar]:hidden {inline
					? ''
					: '-mx-4 px-4 sm:mx-0 sm:px-0'}"
			>
				{#each shown.filter((descriptor) => descriptor.pinned) as descriptor (descriptor.field)}
					{@render choicePill(descriptor)}
				{/each}

				{#if when}
					<Popover title={when.label} class="w-88">
						{#snippet trigger({ open, toggle })}
							<button
								type="button"
								class={PILL}
								aria-expanded={open}
								aria-label="{when.label}: {whenLabel}"
								onclick={toggle}
							>
								<CalendarDays class="size-4 shrink-0 opacity-60" aria-hidden="true" />
								<span class="truncate">{whenLabel}</span>
								<ChevronDown class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
							</button>
						{/snippet}
						{#snippet children({ close })}
							<WhenPicker
								{query}
								field={when.field}
								periods={when.periods}
								{windows}
								onpick={close}
							/>
						{/snippet}
					</Popover>
				{/if}

				{#each shown.filter((descriptor) => !descriptor.pinned) as descriptor (descriptor.field)}
					{@render choicePill(descriptor)}
				{/each}

				{#if waiting.length > 0}
					<Popover title={m.filters_title()} onclose={() => (choosing = null)}>
						{#snippet trigger({ open, toggle })}
							<button
								type="button"
								class="{PILL} border-dashed bg-transparent text-muted-foreground"
								aria-expanded={open}
								onclick={toggle}
							>
								<SlidersHorizontal class="size-4 shrink-0" aria-hidden="true" />
								{m.filters_more()}
							</button>
						{/snippet}
						{#snippet children({ close })}
							{#if choosingFilter}
								{@const descriptor = choosingFilter}
								<p class="px-2.5 pt-1 pb-2 text-sm font-semibold">{descriptor.label}</p>
								<OptionList
									options={descriptor.options}
									fetch={descriptor.fetch}
									multiple={descriptor.multiple}
									selected={valuesOf(descriptor)}
									onpick={(values, option) => {
										// In this order: closing forgets which filter the panel was about.
										choose(descriptor, values, option);
										close();
									}}
								/>
							{:else}
								{#each waiting as descriptor (descriptor.field)}
									<button
										type="button"
										class="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2.5 text-left text-[0.95rem] hover:bg-accent sm:min-h-9 sm:text-sm"
										onclick={() => (choosing = descriptor.field)}
									>
										{descriptor.label}
										<ChevronRight
											class="size-4 shrink-0 text-muted-foreground"
											aria-hidden="true"
										/>
									</button>
								{/each}
							{/if}
						{/snippet}
					</Popover>
				{/if}
			</div>
		{/if}
	</div>

	{#if aside}
		<div class="flex shrink-0 items-center gap-3 text-sm text-muted-foreground">
			{@render aside()}
		</div>
	{/if}
</div>
