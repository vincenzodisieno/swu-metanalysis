<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import type { CardType } from '$lib/cards.svelte';
	import { priceText } from '$lib/prices.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';
	import WishGoal from '$lib/components/wishlist/WishGoal.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const shared = $derived(data.shared);

	type Wish = (typeof data.shared.items)[number];
	type Goal = (typeof data.shared.goals)[number];
	const label = (wish: Wish) =>
		wish.card
			? wish.card.subtitle
				? `${wish.card.name} | ${wish.card.subtitle}`
				: wish.card.name
			: '';

	// The ones the reader could hand over first: that is what they opened the link for.
	const items = $derived(
		[...shared.items].sort((a, b) => Number((b.yours ?? 0) > 0) - Number((a.yours ?? 0) > 0))
	);
	const canGive = $derived(shared.items.filter((wish) => (wish.yours ?? 0) > 0).length);

	async function loadMissing(goal: Goal, pageNumber: number, perPage: number, search: string) {
		const [result, error] = await api
			.request('wishlists.wishlist.shared_goal_missing', {
				params: { token: data.token, id: String(goal.id) },
				query: { page: pageNumber, perPage, search: search || undefined }
			})
			.safe();
		return error ? null : result;
	}
</script>

<!-- Meant for whoever the link was sent to, like a shared list. -->
<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={m.wishlist_shared_title()} subtitle={m.wishlist_shared_subtitle()} />

	<Card>
		<div class="flex flex-col gap-2">
			<p class="text-sm">
				{m.wishlist_shared_missing({ count: shared.missing })}
				{#if priceText(shared.missingCost)}
					· {m.owned_list_cost({ amount: priceText(shared.missingCost)! })}
				{/if}
			</p>
			{#if shared.signedIn}
				{#if shared.items.length > 0}
					<p class="text-sm {canGive > 0 ? 'text-success' : 'text-muted-foreground'}">
						{canGive > 0
							? m.wishlist_shared_can_give({ count: canGive })
							: m.wishlist_shared_none()}
					</p>
				{/if}
			{:else}
				<SignInPrompt message={m.wishlist_shared_sign_in()} />
			{/if}
		</div>
	</Card>

	{#if shared.missing === 0}
		<Card><p class="text-sm text-muted-foreground">{m.wishlist_shared_empty()}</p></Card>
	{/if}

	{#if shared.goals.length > 0}
		<section class="flex flex-col gap-3" aria-labelledby="shared-goals">
			<h2 id="shared-goals" class="text-lg font-semibold">{m.wishlist_goals_title()}</h2>
			{#each shared.goals as goal (goal.id)}
				<WishGoal
					{goal}
					load={(pageNumber, perPage, search) => loadMissing(goal, pageNumber, perPage, search)}
				/>
			{/each}
		</section>
	{/if}

	{#if items.length > 0}
		<section class="flex flex-col gap-3" aria-labelledby="shared-singles">
			<h2 id="shared-singles" class="text-lg font-semibold">{m.wishlist_singles_title()}</h2>
			<Card padding={false}>
				<ul class="flex flex-col divide-y divide-border">
					{#each items as wish, index (wish.card?.id ?? index)}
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
									{m.wishlist_shared_row({ count: wish.missing })}
									{#if priceText(wish.unitPrice)}· {priceText(wish.unitPrice)}{/if}
								</span>
							</div>
							{#if wish.yours !== null}
								<span
									class="shrink-0 rounded border px-1.5 py-0.5 text-xs tabular-nums {wish.yours > 0
										? 'border-success/50 text-success'
										: 'border-border text-muted-foreground'}"
								>
									{m.wishlist_shared_yours({ count: wish.yours })}
								</span>
							{/if}
						</li>
					{/each}
				</ul>
			</Card>
		</section>
	{/if}
</div>
