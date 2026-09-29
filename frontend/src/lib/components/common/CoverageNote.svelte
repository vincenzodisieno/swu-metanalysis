<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { methodHref } from '$lib/method';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Coverage = Registry['meta.meta.coverage']['types']['response']['data'];

	/**
	 * What the scope on screen was actually computed from, and what is missing
	 * from it.
	 *
	 * Every figure on a meta page is an average over the events that were
	 * imported, and an event whose organiser never published its standings is not
	 * a small error in those figures - it is absent from them. No competitor says
	 * how much they are missing, which is only possible because nobody asks; this
	 * is the answer given before the question.
	 *
	 * Fetched here rather than handed down by the page: the answer depends on the
	 * scope and on nothing else, so a page that changes a filter does not have to
	 * remember to pass it on.
	 */
	interface Props {
		/** The encoded list query the page is reading. */
		q: string;
		/**
		 * Adds the week-by-week tally under the summary.
		 *
		 * Off by default: on a meta page the one number is the caveat the figures
		 * need, while on the list of tournaments the breakdown *is* the subject -
		 * which weekend is short, and by how much.
		 */
		weeks?: boolean;
		/**
		 * Folds everything but the headline behind a disclosure.
		 *
		 * The caveat has to be read before the table, which is why this band sits
		 * where it does - but "before" is a position, not a size: open, it is two
		 * hundred pixels of phone between the reader and the ranking. The one
		 * sentence that matters stays visible and the rest is one tap away.
		 *
		 * Off where the breakdown is the subject rather than the caveat, which is
		 * the tournaments page.
		 */
		collapsible?: boolean;
	}

	let { q, weeks = false, collapsible = true }: Props = $props();

	/* The reader's own doing, and separate from the prop: a page that never folds
	   this band is open whatever anybody clicked. */
	let unfolded = $state(false);

	const open = $derived(!collapsible || unfolded);

	let report = $state<Coverage | null>(null);

	/** Enough to see what kind of events are missing without becoming the page. */
	const SHOWN = 8;

	$effect(() => {
		const asked = q;
		let current = true;

		api
			.request('meta.meta.coverage', { query: { q: asked } })
			.safe()
			.then(([result, error]) => {
				// Guarded because the filters can move twice before the first answer
				// arrives, and the slower request would otherwise win.
				if (!current) return;
				report = error ? null : (result.data as Coverage);
			});

		return () => {
			current = false;
		};
	});

	const missing = $derived(report ? report.tournaments - report.withStandings : 0);
	const shown = $derived(report?.missing.slice(0, SHOWN) ?? []);
</script>

{#if report && report.tournaments > 0}
	<div class="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-sm">
		<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
			<span class="font-medium">{m.coverage_title()}</span>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- methodHref() resolves the method route and appends an anchor; the rule cannot see through the call -->
			<a
				class="inline-flex min-h-8 items-center text-xs text-muted-foreground hover:text-foreground hover:underline"
				href={methodHref('coverage')}
			>
				{m.method_explain_short()}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>

		<p class="text-muted-foreground">
			{m.coverage_summary({
				withStandings: report.withStandings,
				tournaments: report.tournaments
			})}
			{m.coverage_lists({ decks: report.entriesWithDeck, entries: report.entries })}
			{#if report.lastDate && !open}
				· {m.coverage_last_event({ date: formatDate(report.lastDate) })}
			{/if}
		</p>

		{#if collapsible}
			<button
				type="button"
				class="inline-flex min-h-8 w-fit items-center gap-1 text-xs text-primary hover:underline"
				aria-expanded={open}
				onclick={() => (unfolded = !unfolded)}
			>
				{open ? m.coverage_less() : m.coverage_more()}
				<ChevronDown
					class="size-3.5 shrink-0 transition-transform {open ? 'rotate-180' : ''}"
					aria-hidden="true"
				/>
			</button>
		{/if}

		{#if open}
			<!-- Why the rest are missing, which used to be one number.
			 Three different people's business: the player who never published a
			 list, the list melee itself rejects, and the one we read short. Only
			 the last is ours, and only the last is left out of the card
			 percentages. -->
			{#if report.entriesUnpublished + report.entriesInvalid + report.entriesPartial > 0}
				<p class="text-xs text-muted-foreground">
					{m.coverage_states({
						unpublished: report.entriesUnpublished,
						invalid: report.entriesInvalid,
						partial: report.entriesPartial
					})}
				</p>
			{/if}

			<!-- The freshness line, always in the same place: "is this last weekend or
			 last month" is the first thing anybody asks of a meta table, and it is
			 not an administrative detail. -->
			<p class="text-xs text-muted-foreground">
				{#if report.lastDate}
					{m.coverage_last_event({ date: formatDate(report.lastDate) })}
				{/if}
				{#if report.lastImportAt}
					· {m.coverage_updated({ date: formatDate(report.lastImportAt) })}
				{/if}
			</p>

			{#if weeks && report.weeks.length > 0}
				<!-- One row per weekend: the total says how much is missing, this says
				 whether it was one bad weekend or every weekend, which is the half
				 that decides whether a trend can be read at all. -->
				<ul
					class="scrollbar-visible flex max-h-40 flex-col gap-0.5 overflow-y-auto border-t border-border pt-2"
				>
					{#each report.weeks as row (row.week)}
						{@const short = row.tournaments - row.withStandings}
						<li class="flex items-baseline justify-between gap-3 text-xs">
							<span class="text-muted-foreground">{formatDate(row.weekend)}</span>
							<span class="tabular-nums {short > 0 ? 'text-warning' : 'text-muted-foreground'}">
								{m.coverage_week_row({
									withStandings: row.withStandings,
									tournaments: row.tournaments
								})}
							</span>
						</li>
					{/each}
				</ul>
			{/if}

			{#if missing > 0 && shown.length > 0}
				<div class="flex flex-col gap-1 border-t border-border pt-2">
					<span class="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
						<CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
						{m.coverage_missing_title({ count: missing })}
					</span>
					<!-- Named one by one rather than counted: "six events are missing" is a
					 disclaimer, and the six names are a fact somebody can go and check. -->
					<ul class="scrollbar-visible flex max-h-32 flex-col gap-0.5 overflow-y-auto">
						{#each shown as event (event.id)}
							<li class="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
								<span class="tabular-nums">{formatDate(event.date)}</span>
								<span class="text-foreground">{event.location}</span>
								<span>{event.type}</span>
								{#if event.organizer}
									<span class="text-foreground">{event.organizer}</span>
								{/if}
								<span class="tabular-nums"
									>{m.coverage_missing_players({ players: event.players })}</span
								>
							</li>
						{/each}
					</ul>
					{#if missing > shown.length}
						<span class="text-xs text-muted-foreground">
							{m.coverage_missing_more({ count: missing - shown.length })}
						</span>
					{/if}
				</div>
			{/if}
		{/if}
	</div>
{/if}
