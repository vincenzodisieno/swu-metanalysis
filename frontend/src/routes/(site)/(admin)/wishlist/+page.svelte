<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import type { CardType } from '$lib/cards.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import DeckExportBar from '$lib/components/decks/DeckExportBar.svelte';
	import WishlistShare from '$lib/components/decks/WishlistShare.svelte';
	import type { Registry } from '$api-registry/schema';

	type Wishlist = Registry['wishlist.wishlist.index']['types']['response']['data'];
	type Wish = Wishlist['items'][number];

	let list = $state<Wishlist | null>(null);
	let busy = $state<number | null>(null);

	async function load() {
		const [result, error] = await api.request('wishlist.wishlist.index', {}).safe();
		list = error ? { items: [], missing: 0, missingCost: null, unpriced: 0 } : result.data;
	}

	$effect(() => {
		void load();
	});

	async function setQuantity(wish: Wish, quantity: number) {
		busy = wish.id;
		const [, error] =
			quantity === 0
				? await api.request('wishlist.wishlist.destroy', { params: { id: String(wish.id) } }).safe()
				: await api
						.request('wishlist.wishlist.update', {
							params: { id: String(wish.id) },
							body: { quantity }
						})
						.safe();
		busy = null;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		await load();
	}

	const money = (price: { amount: number; currency: string }) =>
		new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency }).format(
			price.amount
		);

	const label = (wish: Wish) =>
		wish.card
			? wish.card.subtitle
				? `${wish.card.name} | ${wish.card.subtitle}`
				: wish.card.name
			: '';

	// What is still to get, as the list a shop or a trade binder is asked for.
	const shopping = $derived(
		(list?.items ?? [])
			.filter((wish) => wish.missing > 0 && wish.card)
			.map((wish) => ({
				name: wish.printing ? `${label(wish)} (${wish.printing.variantType})` : label(wish),
				quantity: wish.missing
			}))
	);
</script>

<svelte:head><title>{m.wishlist_title()} · {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={m.wishlist_title()} subtitle={m.wishlist_subtitle()} />

	{#if list === null}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else if list.items.length === 0}
		<Card>
			<p class="text-sm text-muted-foreground">
				{m.wishlist_empty()}
				<a href={resolve('/meta')} class="text-primary hover:underline">{m.nav_meta()}</a>
				·
				<a href={resolve('/cards')} class="text-primary hover:underline">{m.nav_catalog()}</a>
			</p>
		</Card>
	{:else}
		<Card>
			<div class="flex flex-col gap-3">
				<p class="text-sm">
					{m.wishlist_missing({ count: list.missing })}
					{#if list.missingCost}
						· {m.owned_list_cost({ amount: money(list.missingCost) })}
					{/if}
					{#if list.unpriced > 0}
						<span class="text-muted-foreground">
							· {m.owned_list_unpriced({ count: list.unpriced })}
						</span>
					{/if}
				</p>
				{#if shopping.length > 0}
					<DeckExportBar
						swudb={null}
						deck={{ leader: null, base: null, main: shopping, side: [] }}
						name={m.wishlist_title()}
					/>
				{/if}
				<WishlistShare />
			</div>
		</Card>

		<Card padding={false}>
			<ul class="flex flex-col divide-y divide-border">
				{#each list.items as wish (wish.id)}
					<li class="flex items-center gap-3 px-4 py-2.5 {wish.missing === 0 ? 'opacity-60' : ''}">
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
								{wish.missing === 0
									? m.wishlist_done({ owned: wish.owned })
									: m.wishlist_row({
											wanted: wish.quantity,
											owned: wish.owned,
											missing: wish.missing
										})}
								{#if wish.unitPrice && wish.missing > 0}
									· {money(wish.unitPrice)}
								{/if}
							</span>
							{#if wish.source}
								<span class="truncate text-xs text-muted-foreground">{wish.source}</span>
							{/if}
						</div>
						<!-- How many in all, not how many more: the count to buy is worked
							 out against the collection. -->
						<div class="flex shrink-0 items-center gap-1">
							<button
								type="button"
								class="flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
								aria-label={m.wishlist_less({ card: label(wish) })}
								disabled={busy === wish.id}
								onclick={() => setQuantity(wish, wish.quantity - 1)}
							>
								{#if wish.quantity === 1}
									<Trash class="size-4" aria-hidden="true" />
								{:else}
									<Minus class="size-4" aria-hidden="true" />
								{/if}
							</button>
							<span class="min-w-5 text-center text-sm font-semibold tabular-nums">
								{wish.quantity}
							</span>
							<button
								type="button"
								class="flex size-8 items-center justify-center rounded-md border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-40"
								aria-label={m.wishlist_more({ card: label(wish) })}
								disabled={busy === wish.id || wish.quantity >= 99}
								onclick={() => setQuantity(wish, wish.quantity + 1)}
							>
								<Plus class="size-4" aria-hidden="true" />
							</button>
						</div>
					</li>
				{/each}
			</ul>
		</Card>
	{/if}
</div>
