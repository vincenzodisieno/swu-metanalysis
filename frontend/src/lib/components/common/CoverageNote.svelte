<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Database from '@lucide/svelte/icons/database';
	import Popover from './Popover.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { methodHref } from '$lib/method';
	import { formatCount, formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Coverage = Registry['meta.meta.coverage']['types']['response']['data'];

	/**
	 * What the scope on screen was actually computed from, and what is missing
	 * from it.
	 *
	 * An event whose organiser never published its standings is not a small error in
	 * these figures - it is absent from them, and no figure can say so by itself. The
	 * sample size stays on the bar, next to the filters that decide it; which events
	 * are missing and why is one tap behind it.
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
	<Popover title={m.coverage_title()} placement="bottom-end" class="w-96 p-4">
		{#snippet trigger({ open, toggle })}
			<button
				type="button"
				class="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm text-muted-foreground tabular-nums hover:text-foreground"
				aria-expanded={open}
				onclick={toggle}
			>
				<Database class="size-3.5 shrink-0" aria-hidden="true" />
				{m.coverage_sample({
					entries: formatCount(report?.entries ?? 0),
					tournaments: formatCount(report?.withStandings ?? 0)
				})}
			</button>
		{/snippet}
		{#if report}
			<div class="flex flex-col gap-3 text-sm">
				<p>
					{m.coverage_summary({
						withStandings: formatCount(report.withStandings),
						tournaments: formatCount(report.tournaments)
					})}
					{m.coverage_lists({
						decks: formatCount(report.entriesWithDeck),
						entries: formatCount(report.entries)
					})}
				</p>
				<!-- Three different people's business: the player who never published a
					 list, the list melee rejects, and the one we read short. Only the
					 last is ours. -->
				{#if report.entriesUnpublished + report.entriesInvalid + report.entriesPartial > 0}
					<p class="text-muted-foreground">
						{m.coverage_states({
							unpublished: formatCount(report.entriesUnpublished),
							invalid: formatCount(report.entriesInvalid),
							partial: formatCount(report.entriesPartial)
						})}
					</p>
				{/if}
				<p class="text-muted-foreground">
					{#if report.lastDate}
						{m.coverage_last_event({ date: formatDate(report.lastDate) })}
					{/if}
					{#if report.lastImportAt}
						· {m.coverage_updated({ date: formatDate(report.lastImportAt) })}
					{/if}
				</p>
				{#if missing > 0 && shown.length > 0}
					<div class="flex flex-col gap-1.5 border-t border-border pt-3">
						<span class="inline-flex items-center gap-1.5 font-medium">
							<CircleAlert class="size-4 shrink-0 text-warning" aria-hidden="true" />
							{m.coverage_missing_title({ count: formatCount(missing) })}
						</span>
						<!-- Named one by one rather than counted: "six events are missing" is a
							 disclaimer, and the six names are a fact somebody can go and check. -->
						<ul class="flex flex-col gap-1">
							{#each shown as event (event.id)}
								<li class="text-xs text-muted-foreground">
									<span class="tabular-nums">{formatDate(event.date)}</span>
									<span class="text-foreground">{event.location}</span>
									{event.type}
									{#if event.organizer}· {event.organizer}{/if}
									· {m.coverage_missing_players({ players: formatCount(event.players) })}
								</li>
							{/each}
						</ul>
						{#if missing > shown.length}
							<span class="text-xs text-muted-foreground">
								{m.coverage_missing_more({ count: formatCount(missing - shown.length) })}
							</span>
						{/if}
					</div>
				{/if}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- methodHref() resolves the method route and appends an anchor; the rule cannot see through the call -->
				<a class="text-primary hover:underline" href={methodHref('coverage')}>
					{m.method_explain_more()}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		{/if}
	</Popover>
{/if}
