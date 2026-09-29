<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import type { ListQueryState } from '$lib/list-query.svelte';
	import type { Registry } from '$api-registry/schema';

	type Window = Registry['meta.windows.index']['types']['response']['data'][number];

	/**
	 * The five scopes worth one click, each carrying the size of the sample it
	 * would give.
	 *
	 * The filter bar asks a reader to build a question out of six controls. Almost
	 * every question anybody asks of this data is one of these five, and the half
	 * that decides whether the answer is worth reading - how much is in there - is
	 * invisible until after the choice. With the count on the button, picking a
	 * scope is picking a sample size.
	 *
	 * Above the bar rather than inside it: these are not a sixth filter, they are
	 * the shortcut past having to use the other five.
	 */
	interface Props {
		query: ListQueryState;
	}

	let { query }: Props = $props();

	const LABELS: Record<Window['id'], () => string> = {
		week: m.window_week,
		month: m.window_month,
		period: m.window_period,
		set: m.window_set,
		all: m.window_all
	};

	let windows = $state<Window[]>([]);

	$effect(() => {
		const asked = query.param;
		let current = true;

		api
			.request('meta.windows.index', { query: { q: asked } })
			.safe()
			.then(([result, error]) => {
				// The scope can move twice before the first answer lands, and the
				// slower request would otherwise win.
				if (!current) return;
				windows = error ? [] : (result.data as Window[]);
			});

		return () => {
			current = false;
		};
	});

	/** What the query holds for a field, as the plain string a window compares to. */
	function valueOf(field: string): string | null {
		const filter = query.filters.find((candidate) => candidate.field === field);
		if (!filter || Array.isArray(filter.value)) return null;
		return filter.value === undefined || filter.value === null ? null : String(filter.value);
	}

	/** A window is the one in force when both halves of it are. */
	function isActive(entry: Window): boolean {
		const date = query.filters.find((filter) => filter.field === 'date');
		const from =
			date && date.operator === 'gte' && !Array.isArray(date.value) ? String(date.value) : null;
		return from === entry.from && valueOf('set') === entry.set;
	}

	function apply(entry: Window) {
		if (entry.set) query.set('set', 'eq', entry.set);
		else query.clear('set');

		/*
		 * A lower bound, never a range: these windows all run up to today, and an
		 * upper bound written now is the bug the period filter had - a scope saved
		 * on Sunday that still ends on Sunday next week.
		 */
		if (entry.from) query.set('date', 'gte', entry.from);
		else query.clear('date');
	}
</script>

{#if windows.length > 0}
	<div class="flex flex-col gap-1.5">
		<span class="text-xs text-muted-foreground">{m.window_title()}</span>
		<!-- One row that scrolls, rather than a block that wraps: wrapped, five
			 buttons this size are three rows and most of a phone screen between the
			 heading and the table. Scrolling sideways keeps them one tap away and
			 costs one row. -->
		<div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
			{#each windows as entry (entry.id)}
				{@const active = isActive(entry)}
				<button
					type="button"
					class="flex min-h-11 shrink-0 flex-col items-start rounded-lg border px-3 py-1.5 text-left {active
						? 'border-primary bg-primary/10 text-foreground'
						: 'border-border text-muted-foreground hover:border-border hover:bg-accent/50 hover:text-foreground'}"
					aria-pressed={active}
					onclick={() => apply(entry)}
				>
					<span class="text-sm font-medium">{LABELS[entry.id]()}</span>
					<!-- The sample, not the label: two windows can carry the same name in
						 two formats and hold ten decks and four hundred. -->
					<span class="text-xs tabular-nums">
						{m.window_decks({ decks: entry.entries })}
					</span>
				</button>
			{/each}
		</div>
	</div>
{/if}
