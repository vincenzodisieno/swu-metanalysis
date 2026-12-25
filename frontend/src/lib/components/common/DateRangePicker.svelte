<script lang="ts" module>
	const pad = (n: number) => String(n).padStart(2, '0');
	const toISO = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

	function parseISO(value?: string): { y: number; m: number; d: number } | null {
		if (!value) return null;
		const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
		if (!match) return null;
		const y = Number(match[1]);
		const m = Number(match[2]) - 1;
		const d = Number(match[3]);
		if (m < 0 || m > 11 || d < 1 || d > 31) return null;
		return { y, m, d };
	}

	const mondayIndex = (jsDay: number) => (jsDay + 6) % 7;
</script>

<script lang="ts">
	import Calendar from '@lucide/svelte/icons/calendar';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Menu from './Menu.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { cn } from '$lib/utils';

	interface Props {
		from?: string;
		to?: string;
		label?: string;
		hint?: string;
		error?: string;
		placeholder?: string;
		disabled?: boolean;
		id?: string;
		clearable?: boolean;
		/** Same reason as Autocomplete's: the filter bar cannot bind per control. */
		onchange?: (from?: string, to?: string) => void;
	}

	let {
		from = $bindable(),
		to = $bindable(),
		label,
		hint,
		error,
		placeholder = m.common_pick_range(),
		disabled = false,
		id,
		clearable = true,
		onchange
	}: Props = $props();

	const autoId = $props.id();
	let fieldId = $derived(id ?? autoId);

	const locale = getLocale();
	const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
	const displayFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
	const weekdays = Array.from({ length: 7 }, (_, i) =>
		new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 1 + i))
	);

	const today = new Date();
	const todayISO = toISO(today.getFullYear(), today.getMonth(), today.getDate());

	const initial = parseISO(from);
	let viewYear = $state(initial?.y ?? today.getFullYear());
	let viewMonth = $state(initial?.m ?? today.getMonth());

	function syncView() {
		const s = parseISO(from);
		viewYear = s?.y ?? today.getFullYear();
		viewMonth = s?.m ?? today.getMonth();
	}

	const grid = $derived.by(() => {
		const first = new Date(viewYear, viewMonth, 1);
		const lead = mondayIndex(first.getDay());
		const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
		const cells: (number | null)[] = [];
		for (let i = 0; i < lead; i++) cells.push(null);
		for (let d = 1; d <= daysInMonth; d++) cells.push(d);
		while (cells.length % 7 !== 0) cells.push(null);
		return cells;
	});

	const headerLabel = $derived(monthLabel.format(new Date(viewYear, viewMonth, 1)));

	const displayValue = $derived.by(() => {
		const f = parseISO(from);
		const t = parseISO(to);
		if (!f) return '';
		const fLabel = displayFmt.format(new Date(f.y, f.m, f.d));
		if (!t) return `${fLabel} – …`;
		return `${fLabel} – ${displayFmt.format(new Date(t.y, t.m, t.d))}`;
	});

	function prevMonth() {
		if (viewMonth === 0) {
			viewMonth = 11;
			viewYear -= 1;
		} else viewMonth -= 1;
	}

	function nextMonth() {
		if (viewMonth === 11) {
			viewMonth = 0;
			viewYear += 1;
		} else viewMonth += 1;
	}

	function pick(day: number, close: () => void) {
		const iso = toISO(viewYear, viewMonth, day);
		if (!from || (from && to)) {
			from = iso;
			to = '';
			onchange?.(from, undefined);
			return;
		}
		if (iso < from) {
			to = from;
			from = iso;
		} else {
			to = iso;
		}
		onchange?.(from, to);
		close();
	}

	function clear(close: () => void) {
		from = '';
		to = '';
		onchange?.(undefined, undefined);
		close();
	}

	function inRange(iso: string) {
		if (!from || !to) return false;
		return iso > from && iso < to;
	}
</script>

<div class="flex flex-col gap-1.5">
	{#if label}
		<label for={fieldId} class="text-sm font-medium text-foreground">{label}</label>
	{/if}

	<Menu placement="bottom-start" class="w-72 p-3" triggerClass="block w-full">
		{#snippet trigger({ open, toggle })}
			<button
				id={fieldId}
				type="button"
				{disabled}
				aria-haspopup="dialog"
				aria-expanded={open}
				onclick={() => {
					if (!open) syncView();
					toggle();
				}}
				class={cn(
					'flex h-10 w-full items-center justify-between gap-2 rounded-md border bg-background px-3 text-sm transition-colors',
					'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
					'disabled:cursor-not-allowed disabled:opacity-50',
					error ? 'border-destructive' : 'border-input',
					open && 'outline-2 outline-offset-2 outline-ring'
				)}
			>
				<span class={displayValue ? 'text-foreground' : 'text-muted-foreground'}>
					{displayValue || placeholder}
				</span>
				<Calendar class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
			</button>
		{/snippet}

		{#snippet children({ close })}
			<div class="flex items-center justify-between pb-2">
				<button
					type="button"
					aria-label={m.common_previous_month()}
					onclick={prevMonth}
					class="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
				>
					<ChevronLeft class="size-4" aria-hidden="true" />
				</button>
				<span class="text-sm font-medium capitalize">{headerLabel}</span>
				<button
					type="button"
					aria-label={m.common_next_month()}
					onclick={nextMonth}
					class="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
				>
					<ChevronRight class="size-4" aria-hidden="true" />
				</button>
			</div>

			<div class="grid grid-cols-7 gap-0.5 pb-1">
				{#each weekdays as wd (wd)}
					<div
						class="flex h-7 items-center justify-center text-xs font-medium text-muted-foreground"
					>
						{wd}
					</div>
				{/each}
			</div>

			<div class="grid grid-cols-7 gap-0.5">
				{#each grid as day, i (i)}
					{#if day === null}
						<div class="size-9"></div>
					{:else}
						{@const iso = toISO(viewYear, viewMonth, day)}
						{@const isStart = iso === from}
						{@const isEnd = iso === to}
						{@const isEndpoint = isStart || isEnd}
						{@const between = inRange(iso)}
						{@const isToday = iso === todayISO}
						<button
							type="button"
							onclick={() => pick(day, close)}
							class={cn(
								'flex size-9 items-center justify-center rounded-md text-sm transition-colors',
								'hover:bg-accent hover:text-accent-foreground',
								between && 'bg-accent text-accent-foreground',
								isEndpoint &&
									'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
								!isEndpoint && !between && isToday && 'ring-1 ring-ring ring-inset'
							)}
						>
							{day}
						</button>
					{/if}
				{/each}
			</div>

			{#if clearable}
				<div class="flex justify-end pt-2">
					<button
						type="button"
						onclick={() => clear(close)}
						class="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
					>
						{m.common_clear()}
					</button>
				</div>
			{/if}
		{/snippet}
	</Menu>

	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{:else if hint}
		<p class="text-sm text-muted-foreground">{hint}</p>
	{/if}
</div>
