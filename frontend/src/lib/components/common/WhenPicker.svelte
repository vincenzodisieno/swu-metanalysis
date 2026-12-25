<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import DateRangePicker from './DateRangePicker.svelte';
	import Skeleton from './Skeleton.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { dateBounds, type ListQueryState, type PeriodOption } from '$lib/list-query.svelte';
	import type { Registry } from '$api-registry/schema';

	type Window = Registry['meta.windows.index']['types']['response']['data'][number];

	/**
	 * Every way of saying *when*, in one panel: the last days, a stretch between two
	 * changes of the format, or two dates.
	 *
	 * They used to be three controls writing one filter - a row of buttons over the
	 * bar, a period field and a range field inside it - and a reader could not tell
	 * which of them was in force. Each stretch still says how many decks it holds,
	 * because picking a period is picking a sample size.
	 */
	interface Props {
		query: ListQueryState;
		field: string;
		periods: PeriodOption[];
		/** Off on the pages that are not about the meta, whose rows the counts would not match. */
		windows?: boolean;
		onpick: () => void;
	}

	let { query, field, periods, windows = false, onpick }: Props = $props();

	let counts = $state<Window[] | null>(null);

	$effect(() => {
		if (!windows) return;
		const asked = query.param;
		let current = true;
		api
			.request('meta.windows.index', { query: { q: asked } })
			.safe()
			.then(([result, error]) => {
				if (current) counts = error ? [] : (result.data as Window[]);
			});
		return () => {
			current = false;
		};
	});

	const bounds = $derived(dateBounds(query, field));

	const ROLLING_LABELS = { week: m.window_week, month: m.window_month };
	const rolling = $derived(
		(counts ?? []).filter(
			(entry): entry is Window & { id: 'week' | 'month'; from: string } =>
				(entry.id === 'week' || entry.id === 'month') && entry.from !== null
		)
	);

	const isRolling = (from: string) => bounds.from === from && !bounds.to;

	const isPeriod = (period: PeriodOption) =>
		bounds.from === period.from && (period.open ? !bounds.to : bounds.to === period.to);

	function pickRolling(entry: { from: string }) {
		// The last days cut across sets: a week that opened a new one would come up
		// empty under the set before it.
		query.set(field, 'gte', entry.from);
		onpick();
	}

	/*
	 * A stretch still running is stored without an end. Written as a closed range it
	 * froze on the day it was chosen, and a week later the reader was still being
	 * shown the fortnight they had picked with nothing on screen to say so.
	 */
	function pickPeriod(period: PeriodOption) {
		if (period.open) query.set(field, 'gte', period.from);
		else query.set(field, 'between', [period.from, period.to]);
		onpick();
	}

	function pickDates(from?: string, to?: string) {
		if (from && to) query.set(field, 'between', [from, to]);
		else if (from) query.set(field, 'gte', from);
		else if (to) query.set(field, 'lte', to);
		else query.clear(field);
	}

	const ROW =
		'flex min-h-11 w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left text-[0.95rem] hover:bg-accent sm:min-h-9 sm:text-sm';
</script>

{#snippet row(label: string, active: boolean, detail: string | null, onclick: () => void)}
	<button type="button" class={ROW} aria-pressed={active} {onclick}>
		<span class="min-w-0 flex-1 {active ? 'font-semibold' : ''}">{label}</span>
		{#if detail}
			<span class="shrink-0 text-xs text-muted-foreground tabular-nums">{detail}</span>
		{/if}
		{#if active}<Check class="size-4 shrink-0 text-primary" aria-hidden="true" />{/if}
	</button>
{/snippet}

<div class="flex flex-col gap-1">
	{@render row(m.when_everything(), !bounds.from && !bounds.to, null, () => {
		query.clear(field);
		onpick();
	})}
	{#if windows && counts === null}
		<Skeleton class="mx-2.5 h-5 w-2/3" />
		<Skeleton class="mx-2.5 h-5 w-1/2" />
	{/if}
	{#each rolling as entry (entry.id)}
		{@render row(
			ROLLING_LABELS[entry.id](),
			isRolling(entry.from),
			m.window_decks({ decks: entry.entries }),
			() => pickRolling(entry)
		)}
	{/each}

	{#if periods.length > 0}
		<p class="mt-2 px-2.5 text-xs text-muted-foreground">{m.when_between_changes()}</p>
		{#each periods as period (period.value)}
			{@render row(period.label, isPeriod(period), null, () => pickPeriod(period))}
		{/each}
	{/if}

	<div class="mt-2 border-t border-border px-2.5 pt-3 pb-1">
		<DateRangePicker
			label={m.when_dates()}
			from={bounds.from}
			to={bounds.to}
			onchange={pickDates}
		/>
	</div>
</div>
