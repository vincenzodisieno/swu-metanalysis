<script lang="ts">
	import { untrack } from 'svelte';
	import FlipHorizontal from '@lucide/svelte/icons/flip-horizontal';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import CardHolding from '$lib/components/cards/CardHolding.svelte';
	import CardMeta from '$lib/components/cards/CardMeta.svelte';
	import CardPrintings from '$lib/components/cards/CardPrintings.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import { authState } from '$lib/auth.svelte';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Report = Registry['meta.meta.card_meta']['types']['response']['data'];

	let { data }: PageProps = $props();

	const card = $derived(data.card);
	const fullName = $derived(card.subtitle ? `${card.name} | ${card.subtitle}` : card.name);

	/**
	 * Leaders and bases never sit in `deck_cards` - they are columns on the entry
	 * - so asking the card report for one returns a card nobody plays. The deck
	 * they define is the archetype page's subject instead, which is where the
	 * leader's own line sends the reader.
	 */
	const inDecks = $derived(card.type !== 'Leader' && card.type !== 'Base');

	let report = $state<Report | null>(null);
	let loading = $state(false);
	let loadError = $state(false);

	/**
	 * The same scope every data page reads, and the same bar.
	 *
	 * This page used to answer unfiltered and send whoever wanted a set or a
	 * period to a second page that asked the same question again. Two pages
	 * answering one question is one page too many, so the filters came here and
	 * the other one is gone.
	 */
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));

	$effect(() => {
		const id = card.id;
		const q = query.param;
		// The leader thumbnails in the archetype table are drawn by name, and the
		// index that turns a name into a picture is fetched once per session.
		cardArtState.load();
		if (!inDecks || !ready) return;

		untrack(async () => {
			loading = true;
			const [result, error] = await api
				.request('meta.meta.card_meta', { query: { cardId: id, q } })
				.safe();
			loading = false;
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;
		});
	});

	/** Which face the picture shows; the printing strip decides which art. */
	let showBack = $state(false);
	let printingArt = $state<{ front: string | null; back: string | null }>({
		front: null,
		back: null
	});
	let holdingVersion = $state(0);

	const front = $derived(printingArt.front ?? card.frontArt);
	const back = $derived(printingArt.back ?? card.backArt);

	const list = (values: string[]) => (values.length > 0 ? values.join(', ') : null);
</script>

{#snippet stat(label: string, value: string | number | null)}
	{#if value !== null && value !== ''}
		<div class="flex justify-between gap-4 border-b border-border py-1.5 last:border-0">
			<dt class="text-muted-foreground">{label}</dt>
			<dd class="text-right font-medium">{value}</dd>
		</div>
	{/if}
{/snippet}

<!-- A rules box, printed as the card prints it: one paragraph per line break,
	 because the publisher separates two abilities that way and running them
	 together makes one sentence out of two rules. -->
{#snippet rulesBox(label: string, body: string | null)}
	{#if body}
		<div class="flex flex-col gap-1">
			<h3 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</h3>
			<div class="flex flex-col gap-1 text-sm leading-relaxed">
				{#each body.split('\n').filter(Boolean) as line (line)}
					<p>{line}</p>
				{/each}
			</div>
		</div>
	{/if}
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle
		title={card.name}
		subtitle={card.subtitle ?? undefined}
		back={resolve('/(site)/(public)/cards')}
		backLabel={m.card_page_back()}
	/>

	<Card>
		<!-- The picture down one side, everything written about the card beside it:
			 a portrait card is a fifth of a laptop's width and the rest of the row
			 was empty while the text queued up underneath it. -->
		<div class="grid gap-4 sm:grid-cols-[minmax(0,15rem)_1fr] sm:gap-6">
			<div class="flex flex-col gap-2 self-start">
				{#if front}
					<img src={showBack ? (back ?? front) : front} alt={fullName} class="w-full rounded" />
					{#if back}
						<Button variant="outline" size="sm" onclick={() => (showBack = !showBack)}>
							<FlipHorizontal class="size-4" aria-hidden="true" />
							{showBack ? m.catalog_show_front() : m.catalog_show_back()}
						</Button>
					{/if}
				{:else}
					<div class="flex aspect-5/7 items-center justify-center rounded bg-muted">
						<ImageOff class="size-6 text-muted-foreground" aria-hidden="true" />
					</div>
				{/if}
			</div>

			<div class="flex min-w-0 flex-col gap-4">
				{#if card.text || card.deployBox || card.epicAction}
					<div class="flex flex-col gap-3">
						{@render rulesBox(m.card_page_text(), card.text)}
						{@render rulesBox(m.card_page_deploy(), card.deployBox)}
						{@render rulesBox(m.card_page_epic(), card.epicAction)}
					</div>
				{/if}

				<dl class="text-sm">
					{@render stat(m.catalog_set(), card.setName ?? card.set)}
					{@render stat(m.catalog_number(), `${card.set} ${card.number}`)}
					{@render stat(m.catalog_type(), card.type)}
					{@render stat(m.catalog_rarity(), card.rarity)}
					{@render stat(m.catalog_cost(), card.cost)}
					{@render stat(m.catalog_power(), card.power)}
					{@render stat(m.catalog_hp(), card.hp)}
					<!-- An upgrade's own line: the two numbers are what it adds to
						 whatever it is attached to, not what it is worth on its own. -->
					{@render stat(
						m.card_page_upgrade(),
						card.upgradePower === null && card.upgradeHp === null
							? null
							: `+${card.upgradePower ?? 0}/+${card.upgradeHp ?? 0}`
					)}
					<!-- The aspects keep their colour here: it is the one field of the
						 card whose meaning the site encodes as a hue everywhere else. -->
					{#if card.aspects.length > 0}
						<div class="flex justify-between gap-4 border-b border-border py-1.5 last:border-0">
							<dt class="text-muted-foreground">{m.catalog_aspects()}</dt>
							<dd class="flex flex-wrap justify-end gap-x-3 gap-y-1 text-right font-medium">
								{#each card.aspects as aspect (aspect)}
									<span class="flex items-center gap-1.5">
										<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(aspect)}"></span>
										{aspect}
									</span>
								{/each}
							</dd>
						</div>
					{/if}
					{@render stat(m.catalog_arenas(), list(card.arenas))}
					{@render stat(m.catalog_traits(), list(card.traits))}
					{@render stat(m.card_page_keywords(), list(card.keywords))}
					{@render stat(m.card_page_unique(), card.isUnique ? m.card_page_yes() : null)}
					{@render stat(m.card_page_artist(), card.artist)}
				</dl>
			</div>
		</div>
	</Card>

	{#if card.rules}
		<Card>
			{#snippet header()}
				<h2 class="text-lg font-semibold">{m.card_page_rulings()}</h2>
			{/snippet}
			<!-- The publisher's own clarifications, dated by them. Kept apart from
				 the card's text because they are not printed on it: a reader who has
				 the card in hand is looking for what changed since. -->
			<div class="flex flex-col gap-1 text-sm leading-relaxed">
				{#each card.rules.split('\n').filter(Boolean) as line (line)}
					<p>{line}</p>
				{/each}
			</div>
		</Card>
	{/if}

	<!-- The two histories side by side, each exactly half the row. Stacked, each
		 chart is capped at a readable width and leaves the other half of its card
		 white - which is a lot of white for two plots that are read together:
		 what a copy costs, and how much of the field is running it. -->
	<div class="grid items-start gap-4 lg:grid-cols-2">
		<Card class="min-w-0">
			{#snippet header()}
				<h2 class="text-lg font-semibold">{m.card_page_prices()}</h2>
			{/snippet}
			<CardPrintings
				card={{ id: card.id, variantType: card.variantType, printingUid: card.printingUid }}
				bind:art={printingArt}
				bind:owned={holdingVersion}
			/>
			{#if authState.isAuthenticated}
				<div class="border-t border-border pt-3">
					<CardHolding cardId={card.id} refresh={holdingVersion} />
				</div>
			{/if}
		</Card>

		{#if inDecks}
			<Card class="min-w-0">
				{#snippet header()}
					<h2 class="text-lg font-semibold">{m.card_meta_trend_title()}</h2>
				{/snippet}
				{#if report && report.trend.inclusion.length > 1}
					<TrendChart
						wide
						values={report.trend.inclusion}
						labels={report.trend.buckets}
						format={(value) => `${value.toFixed(1)}%`}
						caption={m.card_meta_trend_axis()}
					/>
				{:else if report}
					<p class="text-sm text-muted-foreground">{m.card_page_trend_empty()}</p>
				{:else}
					<Skeleton class="h-40 w-full" rounded="md" />
				{/if}
			</Card>
		{/if}
	</div>

	{#if inDecks}
		<div class="flex flex-col gap-4">
			<h2 class="text-lg font-semibold">{m.card_page_meta()}</h2>

			<FilterBar {filters} {query} />

			<MethodLinks
				topics={[
					{ topic: 'cards', label: m.method_topic_cards() },
					{ topic: 'win', label: m.meta_win_rate() },
					{ topic: 'sample', label: m.method_topic_sample() }
				]}
			/>

			{#if loadError}
				<p class="text-sm text-destructive">{m.common_error_loading()}</p>
			{:else if report}
				<CardMeta {report} {loading} {loadError} charts={false} />
			{:else}
				<Card>
					<div class="flex flex-col gap-3">
						<Skeleton class="h-3 w-40" />
						<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
							{#each { length: 4 }, cell (cell)}
								<div class="flex flex-col gap-1.5">
									<Skeleton class="h-2.5 w-2/3" />
									<Skeleton class="h-5 w-1/2" />
									<Skeleton class="h-2.5 w-3/4" />
								</div>
							{/each}
						</div>
					</div>
				</Card>
			{/if}
		</div>
	{:else if card.type === 'Leader'}
		<!-- A leader is not a slot in a list, it is the deck: what there is to say
			 about how it performs is said by the archetypes it heads. -->
		<p class="text-sm text-muted-foreground">
			{m.card_page_leader_hint()}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the leader page takes the name as a path segment -->
			<a
				href="{resolve('/(site)/(public)/meta')}/{encodeURIComponent(card.name)}"
				class="text-primary hover:underline"
			>
				{m.card_page_leader_link({ leader: card.name })}
			</a>
		</p>
	{/if}
</div>
