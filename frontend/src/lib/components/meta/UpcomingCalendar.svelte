<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import type { Registry } from '$api-registry/schema';

	type Week = Registry['tournaments.upcoming.index']['types']['response']['data'][number];

	/**
	 * The weekends that have not happened yet, and how much of each has arrived.
	 *
	 * Everything else on this page is about events that are over. This is the one
	 * thing the app knows before the fact, and it knows it only because somebody
	 * else publishes the list - so the events are shown as announcements, with
	 * the link back to whoever announced them, and a mark on the ones that have
	 * since turned into results here.
	 *
	 * Fetched rather than handed down: the answer depends on the scope's format
	 * and country and on nothing else, so a page that changes a filter does not
	 * have to remember to pass it on.
	 */
	interface Props {
		/** The encoded list query the page is reading. */
		q: string;
	}

	let { q }: Props = $props();

	let weeks = $state<Week[]>([]);

	$effect(() => {
		const asked = q;
		let current = true;

		api
			.request('tournaments.upcoming.index', { query: { q: asked } })
			.safe()
			.then(([result, error]) => {
				// The filters can move twice before the first answer arrives, and the
				// slower request would otherwise win.
				if (!current) return;
				weeks = error ? [] : (result.data as Week[]);
			});

		return () => {
			current = false;
		};
	});

	/** Nothing announced anywhere ahead is a source problem, not four empty weeks. */
	const anything = $derived(weeks.some((week) => week.events.length > 0));

	/**
	 * The listing these rows were copied from, taken off the rows themselves.
	 *
	 * A link rather than a sentence, because the errors in it are somebody
	 * else's: the listing has been seen to file an Italian town under the Czech
	 * Republic, and the only honest thing this page can do about that is name
	 * where it got the row and let a reader go and look.
	 */
	const source = $derived(weeks.flatMap((week) => week.events)[0]?.sourceUrl ?? null);
</script>

{#if anything}
	<section class="flex flex-col gap-3">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="text-base font-semibold">{m.upcoming_title()}</h2>
			{#if source}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the listing's own address, stored with the row; there is no app route to resolve -->
				<a
					href={source}
					target="_blank"
					rel="noreferrer noopener"
					class="inline-flex min-h-8 items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
				>
					{m.upcoming_source()}
					<ExternalLink class="size-3 shrink-0" aria-hidden="true" />
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<span class="text-xs text-muted-foreground">{m.upcoming_source()}</span>
			{/if}
		</div>

		<!-- One column per week on a wide screen, stacked on a phone: four weekends
			 side by side is the shape of the question, and four columns of one line
			 each at 390px is not. -->
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
			{#each weeks as week (week.week)}
				<div class="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card p-3">
					<div class="flex flex-wrap items-baseline justify-between gap-x-2">
						<span class="text-sm font-medium tabular-nums">{formatDate(week.weekend)}</span>
						<span class="text-xs text-muted-foreground tabular-nums">
							{m.upcoming_progress({ imported: week.imported, events: week.events.length })}
						</span>
					</div>

					{#if week.events.length === 0}
						<p class="text-xs text-muted-foreground">{m.upcoming_none()}</p>
					{:else}
						<!-- pe-2: the list scrolls, and the link at the end of each row was
							 sitting under the scrollbar's thumb - a tap target you have to aim
							 past a control. -->
						<ul
							class="scrollbar-visible flex max-h-64 flex-col divide-y divide-border overflow-y-auto pe-2"
						>
							{#each week.events as event (event.id)}
								<li class="flex items-start justify-between gap-2 py-1.5 text-xs">
									<span class="flex min-w-0 flex-col gap-0.5">
										<span class="flex min-w-0 items-center gap-1.5">
											<!-- The tick is the whole point of listing an event that has
												 already happened: it is the difference between what was
												 announced and what reached the archive. -->
											{#if event.imported}
												<Check
													class="size-3.5 shrink-0 text-success"
													role="img"
													aria-label={m.upcoming_imported()}
												/>
											{/if}
											<span class="truncate" title={event.name}>{event.city || event.name}</span>
										</span>
										<span class="flex min-w-0 items-center gap-1.5 text-muted-foreground">
											<!-- The flag is decorative and the name is what is read; see
												 CountryFlag. -->
											<CountryFlag country={event.country} />
											<span class="truncate">{event.country}</span>
											<FormatBadge format={event.format} class="shrink-0" />
											{#if event.players !== null}
												<span class="tabular-nums">
													{m.upcoming_players({ players: event.players })}
												</span>
											{/if}
										</span>
									</span>
									{#if event.meleeLink ?? event.infoUrl}
										<!-- eslint-disable svelte/no-navigation-without-resolve -- the announcement's own address, stored with the row; there is no app route to resolve -->
										<a
											href={event.meleeLink ?? event.infoUrl ?? undefined}
											target="_blank"
											rel="noreferrer noopener"
											class="flex min-h-8 shrink-0 items-center text-muted-foreground hover:text-foreground"
											aria-label={m.upcoming_open({ event: event.name })}
										>
											<ExternalLink class="size-3.5" aria-hidden="true" />
										</a>
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}
