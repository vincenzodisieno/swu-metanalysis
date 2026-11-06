<script lang="ts">
	import { untrack } from 'svelte';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import Heart from '@lucide/svelte/icons/heart';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { authState } from '$lib/auth.svelte';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';
	import type { Registry } from '$api-registry/schema';

	type Coverage = Registry['collection.collection.coverage']['types']['response']['data'];

	/**
	 * `cards` is the whole list, leader and base included - a deck needs them as
	 * much as the fifty. `source` names where a wish came from, on the wishlist.
	 */
	let { cards, source }: { cards: { name: string; quantity: number }[]; source: string } = $props();

	let coverage = $state<Coverage | null>(null);
	let adding = $state(false);

	// Asked again only when the list itself changes, not on every render of the
	// page around it: the key is the list's own content.
	const asked = $derived(JSON.stringify(cards));

	$effect(() => {
		const list = asked;
		if (!authState.isAuthenticated) return;
		untrack(async () => {
			const [result, error] = await api
				.request('collection.collection.coverage', { body: { cards: JSON.parse(list) } })
				.safe();
			if (list === asked) coverage = error ? null : result.data;
		});
	});

	const money = (price: { amount: number; currency: string }) =>
		new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency }).format(
			price.amount
		);

	const short = $derived(
		(coverage?.rows ?? []).filter((row) => row.missing > 0 || row.missingNow > 0)
	);

	async function wishMissing() {
		if (!coverage) return;
		adding = true;
		const [result, error] = await api
			.request('wishlist.wishlist.add_many', {
				body: {
					cards: coverage.rows
						.filter((row) => row.missing > 0)
						.map((row) => ({ name: row.name, quantity: row.needed })),
					source
				}
			})
			.safe();
		adding = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(
			m.owned_list_wished({ added: result.data.added, raised: result.data.raised })
		);
	}
</script>

<section class="flex flex-col gap-3 border-t border-border pt-4">
	<h3 class="text-sm font-semibold">{m.owned_list_title()}</h3>

	{#if !authState.isAuthenticated}
		<SignInPrompt message={m.owned_list_sign_in()} />
	{:else if coverage}
		<!-- The share of the list already owned, as a bar and in words: the
			 number is what is remembered, the bar is what is seen first. -->
		<div class="flex flex-col gap-1.5">
			<div class="flex items-baseline justify-between gap-2 text-sm">
				<span>
					{m.owned_list_owned({ owned: coverage.owned, needed: coverage.needed })}
				</span>
				<span class="font-semibold tabular-nums">{coverage.percent}%</span>
			</div>
			<div
				class="h-2 overflow-hidden rounded-full bg-muted"
				role="progressbar"
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={coverage.percent}
				aria-label={m.owned_list_title()}
			>
				<div class="h-full rounded-full bg-primary" style="width: {coverage.percent}%"></div>
			</div>
		</div>

		{#if coverage.missing === 0 && coverage.missingNow === 0}
			<p class="text-sm text-success">{m.owned_list_complete()}</p>
		{:else}
			<p class="text-sm text-muted-foreground">
				{m.owned_list_missing({ count: coverage.missing })}
				{#if coverage.missingCost}
					· {m.owned_list_cost({ amount: money(coverage.missingCost) })}
				{/if}
				{#if coverage.unpricedMissing > 0}
					· {m.owned_list_unpriced({ count: coverage.unpricedMissing })}
				{/if}
			</p>
			{#if coverage.lentAway > 0}
				<!-- The part of A8.8 the collection could not say on its own: the list
					 is owned, the copies are in somebody else's binder. -->
				<p class="inline-flex items-center gap-1.5 text-sm text-warning">
					<HandCoins class="size-4 shrink-0" aria-hidden="true" />
					{m.owned_list_lent_away({ count: coverage.lentAway, now: coverage.missingNow })}
				</p>
			{/if}

			<ul class="flex flex-col divide-y divide-border/60">
				{#each short as row (row.name)}
					<li class="flex items-center justify-between gap-3 py-1.5 text-sm">
						<CardName name={row.name} />
						<span
							class="flex shrink-0 items-baseline gap-2 text-xs text-muted-foreground tabular-nums"
						>
							<span>{m.owned_list_row({ owned: row.owned, needed: row.needed })}</span>
							{#if row.lent > 0}
								<span class="text-warning">{m.owned_list_row_lent({ count: row.lent })}</span>
							{/if}
							{#if row.missingCost}
								<span>{money(row.missingCost)}</span>
							{/if}
						</span>
					</li>
				{/each}
			</ul>

			{#if coverage.missing > 0}
				<div class="flex flex-wrap items-center gap-2">
					<Button size="sm" variant="outline" disabled={adding} onclick={wishMissing}>
						<Heart class="size-4" aria-hidden="true" />
						{m.owned_list_wish_missing()}
					</Button>
					<a href={resolve('/wishlist')} class="text-xs text-primary hover:underline">
						{m.owned_list_open_wishlist()}
					</a>
				</div>
			{/if}
		{/if}
	{:else}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{/if}
</section>
