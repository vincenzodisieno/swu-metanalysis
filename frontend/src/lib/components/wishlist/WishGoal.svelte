<script lang="ts">
	import { untrack } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import Search from '@lucide/svelte/icons/search';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import type { CardType } from '$lib/cards.svelte';
	import { downloadCsv, toCsv, type CsvColumn } from '$lib/csv';
	import { fileSlug } from '$lib/deck-export';
	import { priceState, priceText } from '$lib/prices.svelte';
	import { countingOf, goalTitle } from '$lib/wishlist';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import type { Registry } from '$api-registry/schema';

	type Goal = Registry['wishlist.wishlist.goals']['types']['response']['data'][number];
	type Page = Registry['wishlist.wishlist.goal_missing']['types']['response'];
	type Unit = Page['data'][number];

	/**
	 * One goal: what it asks, how far along it is, and - opened - the cards it
	 * is still missing, a page at a time. `load` is the owner's endpoint or the
	 * shared link's; `onremove` only exists for the owner.
	 */
	let {
		goal,
		load,
		onremove
	}: {
		goal: Goal;
		load: (page: number, perPage: number, search: string) => Promise<Page | null>;
		onremove?: () => void;
	} = $props();

	const PER_PAGE = 60;

	let open = $state(false);
	let units = $state<Unit[]>([]);
	let page = $state(0);
	let lastPage = $state(1);
	let loading = $state(false);
	let search = $state('');
	let exporting = $state(false);

	const title = $derived(goalTitle(goal));
	const counting = $derived(countingOf(goal.counting));
	const share = $derived(goal.units > 0 ? (goal.complete / goal.units) * 100 : 100);

	async function fetchPage(next: number, words: string) {
		loading = true;
		const result = await load(next, PER_PAGE, words);
		loading = false;
		// A slower answer for words since changed is dropped, not shown.
		if (!result || words !== search.trim()) return;
		units = next === 1 ? result.data : [...units, ...result.data];
		page = next;
		lastPage = result.meta.lastPage;
	}

	// Opened, or the words changed, or the goal was set again: start over.
	$effect(() => {
		if (!open) return;
		const words = search.trim();
		void goal.missing;
		const timer = setTimeout(() => untrack(() => fetchPage(1, words)), words ? 250 : 0);
		return () => clearTimeout(timer);
	});

	const labelOf = (unit: Unit) =>
		unit.card
			? unit.card.subtitle
				? `${unit.card.name} | ${unit.card.subtitle}`
				: unit.card.name
			: '';

	const CSV_COLUMNS: CsvColumn<Unit>[] = [
		{ label: m.csv_card(), value: labelOf },
		{ label: m.csv_set(), value: (unit) => unit.printing?.set ?? unit.card?.set },
		{ label: m.csv_number(), value: (unit) => unit.printing?.number ?? unit.card?.number },
		{ label: m.csv_version(), value: (unit) => unit.version },
		{ label: m.csv_owned(), value: (unit) => unit.owned },
		{ label: m.csv_missing(), value: (unit) => unit.missing }
	];

	// The whole goal, not the page on screen: a shopping list cut at sixty is no use.
	async function exportCsv() {
		exporting = true;
		const result = await load(1, 5000, '');
		exporting = false;
		if (result) downloadCsv(fileSlug(title), toCsv(CSV_COLUMNS, result.data));
	}
</script>

<Card>
	<div class="flex flex-col gap-3">
		<div class="flex items-start justify-between gap-3">
			<div class="flex min-w-0 flex-col gap-0.5">
				<!-- The way of counting beside the title: two goals on one set differ
					 only by it, and read as the same goal twice without it. -->
				<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
					<h3 class="text-base font-semibold">{title}</h3>
					<span class="rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground"
						>{counting.short()}</span
					>
				</div>
				<span class="text-xs text-muted-foreground">{counting.hint()}</span>
			</div>
			{#if onremove}
				<button
					type="button"
					class="flex size-8 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-destructive"
					aria-label={m.wishlist_goal_remove({ goal: title })}
					title={m.wishlist_goal_remove({ goal: title })}
					onclick={onremove}
				>
					<Trash class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</div>

		<!-- How far along, as a share of the cards the goal covers: the bar is the
			 magnitude, the sentence beside it the count to act on. -->
		<div class="flex flex-col gap-1.5">
			<div class="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
				<div class="h-full rounded-full bg-primary" style="width: {share}%"></div>
			</div>
			<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
				<span class="tabular-nums">
					{#if goal.missing === 0}
						<span class="text-success">{m.wishlist_goal_done()}</span>
					{:else}
						{@const cost = priceText(goal.missingCost)}
						{@const unpriced = goal.unpriced[priceState.source]}
						{m.wishlist_missing({ count: goal.missing })}
						{#if cost}· {m.owned_list_cost({ amount: cost })}{/if}
						{#if unpriced > 0}
							<span class="text-muted-foreground">
								· {m.owned_list_unpriced({ count: unpriced })}
							</span>
						{/if}
					{/if}
				</span>
				<span class="text-xs text-muted-foreground tabular-nums">
					{m.wishlist_goal_progress({ complete: goal.complete, units: goal.units })}
				</span>
			</div>
		</div>

		{#if goal.missing > 0}
			<div class="flex flex-wrap items-center gap-2">
				<Button size="sm" variant="outline" aria-expanded={open} onclick={() => (open = !open)}>
					{open ? m.wishlist_goal_hide() : m.wishlist_goal_show()}
					{#snippet trailingIcon()}
						<ChevronDown
							class="size-4 transition-transform {open ? 'rotate-180' : ''}"
							aria-hidden="true"
						/>
					{/snippet}
				</Button>
				<Button size="sm" variant="ghost" disabled={exporting} onclick={exportCsv}>
					{#snippet leadingIcon()}
						<FileSpreadsheet class="size-4" aria-hidden="true" />
					{/snippet}
					{m.csv_export()}
				</Button>
			</div>
		{/if}

		{#if open}
			<div class="w-full max-w-sm">
				<Input type="search" placeholder={m.wishlist_goal_search()} bind:value={search}>
					{#snippet leadingIcon()}
						<Search class="size-4" aria-hidden="true" />
					{/snippet}
				</Input>
			</div>

			{#if units.length === 0 && !loading}
				<p class="text-sm text-muted-foreground">{m.wishlist_goal_none_found()}</p>
			{:else}
				<ul class="-mx-4 flex flex-col divide-y divide-border border-t border-border sm:-mx-6">
					{#each units as unit, index (`${unit.card?.id}-${unit.printing?.id ?? unit.version ?? index}`)}
						<li class="flex items-center gap-3 px-4 py-2 sm:px-6">
							<CardImage
								name={labelOf(unit)}
								type={unit.card?.type as CardType | undefined}
								art={unit.printing
									? { front: unit.printing.frontArt, back: unit.printing.backArt }
									: unit.card
										? { front: unit.card.frontArt, back: unit.card.backArt }
										: null}
								class="h-14 w-10 shrink-0 bg-muted"
							/>
							<div class="flex min-w-0 flex-1 flex-col gap-0.5">
								{#if unit.card}
									<a
										href={resolve('/(site)/(public)/cards/[id]', { id: String(unit.card.id) })}
										class="min-w-0 truncate text-sm font-medium hover:underline"
									>
										<CardName name={labelOf(unit)} />
									</a>
								{/if}
								<span class="truncate text-xs text-muted-foreground">
									{unit.printing?.set ?? unit.card?.set}
									{unit.printing?.number ?? unit.card?.number}
									{#if unit.version}· {unit.version}{/if}
								</span>
								<span class="text-xs text-muted-foreground tabular-nums">
									{m.wishlist_row({
										wanted: unit.target,
										owned: unit.owned,
										missing: unit.missing
									})}
									{#if priceText(unit.unitPrice)}· {priceText(unit.unitPrice)}{/if}
								</span>
							</div>
							{#if unit.yours !== null}
								<span
									class="shrink-0 rounded border px-1.5 py-0.5 text-xs tabular-nums {unit.yours > 0
										? 'border-success/50 text-success'
										: 'border-border text-muted-foreground'}"
								>
									{m.wishlist_shared_yours({ count: unit.yours })}
								</span>
							{/if}
						</li>
					{/each}
				</ul>
				{#if page < lastPage}
					<div>
						<Button
							size="sm"
							variant="outline"
							disabled={loading}
							onclick={() => fetchPage(page + 1, search.trim())}
						>
							{m.wishlist_goal_more()}
						</Button>
					</div>
				{/if}
			{/if}
		{/if}
	</div>
</Card>
