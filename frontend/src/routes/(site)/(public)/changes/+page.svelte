<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { archetypePath } from '$lib/archetype';
	import { cardArtState, type CardType } from '$lib/cards.svelte';
	import { deckLabel, formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import Explain from '$lib/components/common/Explain.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	$effect(() => {
		cardArtState.load();
	});

	/**
	 * The format's own history, and what one entry in it did.
	 *
	 * A ban list is the most-read thing that happens to a format and the only
	 * moment when everybody agrees the metagame is about to be different. Until
	 * now it was an administrative table: the dates were in the database and the
	 * consequences were left to the reader's memory.
	 *
	 * Which announcement is being read lives in the address rather than in a
	 * variable, so a comparison can be sent to somebody - which is most of what
	 * this page is for.
	 */
	function chooseHref(entry: { format: string; effectiveOn: string }): string {
		const next = new URL(page.url);
		next.searchParams.set('on', entry.effectiveOn);
		next.searchParams.set('format', entry.format);
		return `${next.pathname}${next.search}`;
	}

	function choose(event: MouseEvent, entry: { format: string; effectiveOn: string }) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
			return;
		}
		event.preventDefault();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this page's own address with two search params changed
		goto(chooseHref(entry), { replaceState: true, noScroll: true, keepFocus: true });
	}

	const isChosen = (
		chosen: { format: string; effectiveOn: string } | null,
		entry: { format: string; effectiveOn: string }
	) => chosen?.effectiveOn === entry.effectiveOn && chosen?.format === entry.format;

	const signed = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}`;

	const share = (value: number | null) => (value === null ? '—' : `${value.toFixed(1)}%`);

	const KIND_LABELS: Record<string, () => string> = {
		ban: m.changes_kind_ban,
		suspension: m.changes_kind_suspension,
		restore: m.changes_kind_restore,
		rotation: m.changes_kind_rotation,
		release: m.changes_kind_release
	};

	const kindLabel = (kind: string) => (KIND_LABELS[kind] ?? (() => kind))();

	/** The key the art index is built on: "Name, Subtitle". See $shared/cards. */
	const fullName = (card: { name: string; subtitle: string | null }) =>
		card.subtitle ? `${card.name}, ${card.subtitle}` : card.name;
</script>

<div class="mx-auto flex w-full max-w-5xl flex-col gap-5">
	<PageTitle title={m.changes_title()} subtitle={m.changes_subtitle()} />

	<!-- One await around the whole body: the chronology, which announcement is
		 being read and what it did are one answer, settled in that order. In a
		 document it is already resolved; on a navigation the page draws now and
		 this fills in. See deferred. -->
	{#await data.view}
		<div class="grid grid-cols-1 gap-5 lg:grid-cols-[18rem_1fr]">
			<Skeleton class="h-96 w-full" />
			<Skeleton class="h-96 w-full" />
		</div>
	{:then view}
		{#if view.announcements.length === 0}
			<Card><p class="text-sm text-muted-foreground">{m.changes_empty()}</p></Card>
		{:else}
			<div class="grid grid-cols-1 gap-5 lg:grid-cols-[18rem_1fr]">
				<!-- The chronology stays beside the comparison rather than above it: the
					 question "and what did the one before that do" is one click, and the
					 answer replaces the panel instead of the page. -->
				<section class="flex min-w-0 flex-col gap-2">
					<h2 class="text-base font-semibold">{m.changes_history()}</h2>
					<ul
						class="scrollbar-visible flex max-h-[32rem] flex-col divide-y divide-border overflow-y-auto rounded-lg border border-border"
					>
						{#each view.announcements as entry (entry.format + entry.effectiveOn)}
							<li>
								<!-- eslint-disable svelte/no-navigation-without-resolve -- chooseHref rewrites this page's own address, locale prefix and all; see choose() -->
								<a
									href={chooseHref(entry)}
									onclick={(event) => choose(event, entry)}
									class="flex flex-col gap-0.5 px-3 py-2 text-sm {isChosen(view.chosen, entry)
										? 'bg-accent'
										: 'hover:bg-accent/50'}"
									aria-current={isChosen(view.chosen, entry) ? 'true' : undefined}
								>
									<span class="flex items-baseline justify-between gap-2">
										<span class="font-medium tabular-nums">{formatDate(entry.effectiveOn)}</span>
										<span class="text-xs text-muted-foreground">{entry.format}</span>
									</span>
									<span class="text-xs text-muted-foreground">
										{entry.cards.map((card) => card.name).join(', ')}
									</span>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</li>
						{/each}
					</ul>
				</section>

				<section class="flex min-w-0 flex-col gap-3">
					{#if view.chosen}
						<Card>
							<div class="flex flex-col gap-3">
								<div class="flex flex-wrap items-baseline justify-between gap-2">
									<h2 class="text-base font-semibold">
										{m.changes_of({ date: formatDate(view.chosen.effectiveOn) })}
									</h2>
									<Explain
										topic="rules"
										label={m.method_topic_rules()}
										note={m.method_rules_scope()}
									/>
								</div>
								<ul class="flex flex-wrap gap-3">
									{#each view.chosen.cards as card (card.name + card.kind)}
										{@const leader = card.card?.type === 'Leader'}
										<li class="flex items-center gap-2 text-sm">
											<!-- Asked for by the printing the change resolved to, not by the
												 bare name: four leaders are called Boba Fett and an
												 announcement names only one of them, so the name alone draws
												 nothing. A leader is also printed landscape, so the frame
												 follows the type rather than being one shape for both. -->
											<CardImage
												name={card.card ? fullName(card.card) : card.name}
												type={(card.card?.type ?? undefined) as CardType | undefined}
												class="{leader ? 'h-14 w-20' : 'h-16 w-12'} shrink-0 rounded bg-muted"
											/>
											<span class="flex min-w-0 flex-col leading-tight">
												<CardName
													name={card.card ? fullName(card.card) : card.name}
													type={(card.card?.type ?? undefined) as CardType | undefined}
													class="max-w-40"
												>
													{card.name}
												</CardName>
												{#if card.card?.subtitle}
													<span class="max-w-40 truncate text-xs" title={card.card.subtitle}>
														{card.card.subtitle}
													</span>
												{/if}
												<span class="text-xs text-muted-foreground">{kindLabel(card.kind)}</span>
											</span>
										</li>
									{/each}
								</ul>
							</div>
						</Card>

						{#if view.impact}
							<Card>
								<div class="flex flex-col gap-3">
									<div class="flex flex-wrap items-baseline justify-between gap-2">
										<h2 class="text-base font-semibold">{m.changes_impact()}</h2>
										<span class="text-xs text-muted-foreground tabular-nums">
											{formatDate(view.impact.before.from)} – {formatDate(view.impact.before.to)}
											&rarr;
											{formatDate(view.impact.after.from)}{view.impact.after.open
												? ` – ${m.changes_today()}`
												: ` – ${formatDate(view.impact.after.to)}`}
										</span>
									</div>
									<!-- The two stretches the change separates, not a fixed number of
										 days either side: those are the only windows in which the legal
										 pool did not move. -->
									<p class="text-xs text-muted-foreground">{m.changes_impact_hint()}</p>

									<ul class="flex flex-col divide-y divide-border">
										{#each view.impact.archetypes as row (row.leader + row.base)}
											<li class="flex items-center justify-between gap-3 py-2 text-sm">
												<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypePath resolves the route and appends the pair -->
												<a
													href={archetypePath(row.leader, row.base)}
													class="flex min-w-0 items-center gap-2 hover:underline"
												>
													<CardImage
														name={row.leader}
														type="Leader"
														class="h-10 w-15 shrink-0 rounded bg-muted"
													/>
													<!-- Leader over base rather than one line: truncated to a
														 phone's width the single label loses the base, which is
														 half of what names an archetype. -->
													<span class="flex min-w-0 items-center gap-2">
														<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"
														></span>
														<span
															class="flex min-w-0 flex-col leading-tight"
															title={deckLabel(row.leader, row.base)}
														>
															<span class="truncate">{row.leader}</span>
															<span class="truncate text-xs text-muted-foreground">{row.base}</span>
														</span>
													</span>
												</a>
												<!-- eslint-enable svelte/no-navigation-without-resolve -->
												<span class="flex shrink-0 flex-col items-end leading-tight tabular-nums">
													<span class="whitespace-nowrap">
														<span class="text-muted-foreground">{share(row.beforePercentage)}</span>
														<span
															class={row.delta > 0
																? 'text-success'
																: row.delta < 0
																	? 'text-destructive'
																	: 'text-muted-foreground'}
														>
															&rarr; {share(row.afterPercentage)}
														</span>
													</span>
													<span
														class="text-xs {row.delta > 0
															? 'text-success'
															: row.delta < 0
																? 'text-destructive'
																: 'text-muted-foreground'}"
													>
														{signed(row.delta)}
														{#if row.beforePercentage === null}
															<span class="text-muted-foreground">{m.changes_new()}</span>
														{:else if row.afterPercentage === null}
															<span class="text-muted-foreground">{m.changes_gone()}</span>
														{/if}
													</span>
												</span>
											</li>
										{/each}
									</ul>
								</div>
							</Card>
						{:else}
							<Card>
								<p class="text-sm text-muted-foreground">{m.changes_no_impact()}</p>
							</Card>
						{/if}
					{/if}
				</section>
			</div>
		{/if}
	{/await}

	<p class="text-xs text-muted-foreground">
		{m.changes_source()}
		<a class="text-primary hover:underline" href={resolve('/method')}>{m.nav_method()}</a>
	</p>
</div>
