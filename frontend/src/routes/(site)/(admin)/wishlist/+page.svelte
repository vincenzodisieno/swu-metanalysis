<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import type { CardType } from '$lib/cards.svelte';
	import { priceState, priceText } from '$lib/prices.svelte';
	import { NO_PRICES } from '$shared/prices';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import DeckExportBar from '$lib/components/decks/DeckExportBar.svelte';
	import WishlistShare from '$lib/components/decks/WishlistShare.svelte';
	import WishGoal from '$lib/components/wishlist/WishGoal.svelte';
	import GoalForm from '$lib/components/wishlist/GoalForm.svelte';
	import type { Registry } from '$api-registry/schema';

	type Wishlist = Registry['wishlist.wishlist.index']['types']['response']['data'];
	type Wish = Wishlist['items'][number];
	type Goal = Registry['wishlist.wishlist.goals']['types']['response']['data'][number];

	const EMPTY: Wishlist = {
		items: [],
		complete: 0,
		missing: 0,
		missingCost: NO_PRICES,
		unpriced: { cardmarket: 0, tcgplayer: 0 }
	};

	let list = $state<Wishlist | null>(null);
	let goals = $state<Goal[] | null>(null);
	let busy = $state<number | null>(null);

	/** The catalog tab the reader came from, to start the form on it. */
	const fromSet = $derived(page.url.searchParams.get('set'));

	async function loadList() {
		const [result, error] = await api.request('wishlist.wishlist.index', {}).safe();
		list = error ? EMPTY : result.data;
	}

	async function loadGoals() {
		const [result, error] = await api.request('wishlist.wishlist.goals', {}).safe();
		goals = error ? [] : result.data;
	}

	$effect(() => {
		void loadList();
		void loadGoals();
	});

	const missing = $derived(
		(list?.missing ?? 0) + (goals ?? []).reduce((sum, goal) => sum + goal.missing, 0)
	);

	async function loadMissing(goal: Goal, pageNumber: number, perPage: number, search: string) {
		const [result, error] = await api
			.request('wishlist.wishlist.goal_missing', {
				params: { id: String(goal.id) },
				query: { page: pageNumber, perPage, search: search || undefined }
			})
			.safe();
		return error ? null : result;
	}

	async function removeGoal(goal: Goal) {
		const [, error] = await api
			.request('wishlist.wishlist.destroy_goal', { params: { id: String(goal.id) } })
			.safe();
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(m.wishlist_goal_removed());
		await loadGoals();
	}

	/*
	 * The stepper counts the copies still to look for, which is what the reader
	 * thinks in; the wish stores the total they want, so the collection keeps
	 * answering on its own as copies arrive.
	 */
	async function setMissing(wish: Wish, wanted: number) {
		busy = wish.id;
		const [, error] =
			wanted === 0
				? await api.request('wishlist.wishlist.destroy', { params: { id: String(wish.id) } }).safe()
				: await api
						.request('wishlist.wishlist.update', {
							params: { id: String(wish.id) },
							body: { quantity: wish.owned + wanted }
						})
						.safe();
		busy = null;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		await loadList();
	}

	async function clearComplete() {
		const [result, error] = await api.request('wishlist.wishlist.clear_complete', {}).safe();
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(m.wishlist_cleared({ count: result.data.removed }));
		await loadList();
	}

	const label = (wish: Wish) =>
		wish.card
			? wish.card.subtitle
				? `${wish.card.name} | ${wish.card.subtitle}`
				: wish.card.name
			: '';

	// The single cards as the list a shop or a trade binder is asked for.
	const shopping = $derived(
		(list?.items ?? [])
			.filter((wish) => wish.card)
			.map((wish) => ({
				name: wish.printing ? `${label(wish)} (${wish.printing.variantType})` : label(wish),
				quantity: wish.missing
			}))
	);
</script>

<svelte:head><title>{m.wishlist_title()} · {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={m.wishlist_title()} subtitle={m.wishlist_subtitle()} />

	{#if list === null || goals === null}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else}
		<Card>
			<div class="flex flex-col gap-3">
				<p class="text-sm font-medium tabular-nums">
					{missing > 0 ? m.wishlist_total({ count: missing }) : m.wishlist_empty()}
				</p>
				<WishlistShare />
			</div>
		</Card>

		<section class="flex flex-col gap-3" aria-labelledby="wishlist-goals">
			<div class="flex flex-col gap-0.5">
				<h2 id="wishlist-goals" class="text-lg font-semibold">{m.wishlist_goals_title()}</h2>
				<p class="text-sm text-muted-foreground">{m.wishlist_goals_hint()}</p>
			</div>
			{#if goals.length === 0}
				<p class="text-sm text-muted-foreground">{m.wishlist_goals_empty()}</p>
			{/if}
			{#each goals as goal (goal.id)}
				<WishGoal
					{goal}
					load={(pageNumber, perPage, search) => loadMissing(goal, pageNumber, perPage, search)}
					onremove={() => removeGoal(goal)}
				/>
			{/each}
			<GoalForm initialSet={fromSet} oncreated={loadGoals} />
		</section>

		<section class="flex flex-col gap-3" aria-labelledby="wishlist-singles">
			<div class="flex flex-col gap-0.5">
				<h2 id="wishlist-singles" class="text-lg font-semibold">{m.wishlist_singles_title()}</h2>
				<p class="text-sm text-muted-foreground">{m.wishlist_singles_hint()}</p>
			</div>

			{#if list.items.length === 0}
				<p class="text-sm text-muted-foreground">
					{m.wishlist_singles_empty()}
					<a href={resolve('/cards')} class="text-primary hover:underline">{m.nav_catalog()}</a>
				</p>
			{:else}
				{@const cost = priceText(list.missingCost)}
				{@const unpriced = list.unpriced[priceState.source]}
				<Card>
					<div class="flex flex-col gap-3">
						<p class="text-sm tabular-nums">
							{m.wishlist_missing({ count: list.missing })}
							{#if cost}· {m.owned_list_cost({ amount: cost })}{/if}
							{#if unpriced > 0}
								<span class="text-muted-foreground">
									· {m.owned_list_unpriced({ count: unpriced })}
								</span>
							{/if}
						</p>
						<DeckExportBar
							swudb={null}
							deck={{ leader: null, base: null, main: shopping, side: [] }}
							name={m.wishlist_singles_title()}
						/>
					</div>
				</Card>

				<Card padding={false}>
					<ul class="flex flex-col divide-y divide-border">
						{#each list.items as wish (wish.id)}
							<li class="flex items-center gap-3 px-4 py-2.5">
								<CardImage
									name={label(wish)}
									type={wish.card?.type as CardType | undefined}
									art={wish.printing
										? { front: wish.printing.frontArt, back: wish.printing.backArt }
										: wish.card
											? { front: wish.card.frontArt, back: wish.card.backArt }
											: null}
									class="h-14 w-10 shrink-0 bg-muted"
								/>
								<div class="flex min-w-0 flex-1 flex-col gap-0.5">
									{#if wish.card}
										<a
											href={resolve('/(site)/(public)/cards/[id]', { id: String(wish.card.id) })}
											class="min-w-0 truncate text-sm font-medium hover:underline"
										>
											<CardName name={label(wish)} />
										</a>
									{/if}
									<span class="truncate text-xs text-muted-foreground">
										{wish.printing
											? `${wish.printing.variantType} · ${wish.printing.set} ${wish.printing.number}`
											: m.wishlist_any_version()}
									</span>
									<span class="text-xs text-muted-foreground tabular-nums">
										{m.wishlist_row({
											wanted: wish.quantity,
											owned: wish.owned,
											missing: wish.missing
										})}
										{#if priceText(wish.unitPrice)}· {priceText(wish.unitPrice)}{/if}
									</span>
									{#if wish.source}
										<span class="truncate text-xs text-muted-foreground">{wish.source}</span>
									{/if}
								</div>
								<div class="flex shrink-0 items-center gap-1">
									<button
										type="button"
										class="flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
										aria-label={m.wishlist_less({ card: label(wish) })}
										disabled={busy === wish.id}
										onclick={() => setMissing(wish, wish.missing - 1)}
									>
										{#if wish.missing === 1}
											<Trash class="size-4" aria-hidden="true" />
										{:else}
											<Minus class="size-4" aria-hidden="true" />
										{/if}
									</button>
									<span class="min-w-5 text-center text-sm font-semibold tabular-nums">
										{wish.missing}
									</span>
									<button
										type="button"
										class="flex size-8 items-center justify-center rounded-md border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-40"
										aria-label={m.wishlist_more({ card: label(wish) })}
										disabled={busy === wish.id || wish.quantity >= 99}
										onclick={() => setMissing(wish, wish.missing + 1)}
									>
										<Plus class="size-4" aria-hidden="true" />
									</button>
								</div>
							</li>
						{/each}
					</ul>
				</Card>
			{/if}

			{#if list.complete > 0}
				<p class="text-sm text-muted-foreground">
					{m.wishlist_complete_count({ count: list.complete })} ·
					<button type="button" class="text-primary hover:underline" onclick={clearComplete}>
						{m.wishlist_clear_complete()}
					</button>
				</p>
			{/if}
		</section>
	{/if}
</div>
