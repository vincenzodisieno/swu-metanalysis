<script lang="ts">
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
	}

	let { q }: Props = $props();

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
		</p>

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
	</div>
{/if}
