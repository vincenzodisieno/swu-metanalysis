<script lang="ts">
	import Layers from '@lucide/svelte/icons/layers';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { authState } from '$lib/auth.svelte';
	import { collectionLocaleState } from '$lib/collection-locale.svelte';
	import { COPY_LOCALES, copyLocaleLabel } from '$lib/collection.svelte';
	import { COLLECTION_VIEWS, type CollectionView } from '$shared/catalog';
	import { viewLabels, type CollectionSummary } from '$lib/catalog.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';

	/**
	 * `refresh` is bumped by the catalog after a count or a loan changes, which
	 * is how the figures follow a +1 on a tile without a store of their own.
	 */
	let {
		view = $bindable(),
		collecting = $bindable(),
		set = '',
		refresh = 0
	}: {
		view: CollectionView | '';
		collecting: boolean;
		set?: string;
		refresh?: number;
	} = $props();

	let summary = $state<CollectionSummary | null>(null);

	$effect(() => {
		void refresh;
		if (!authState.isAuthenticated) {
			summary = null;
			return;
		}
		api
			.request('collection.collection.summary', {})
			.safe()
			.then(([result, error]) => {
				if (!error) summary = result.data;
			});
	});

	const progress = $derived(summary?.sets.find((entry) => entry.set === set) ?? null);

	function money(value: { amount: number; currency: string }): string {
		return new Intl.NumberFormat(undefined, { style: 'currency', currency: value.currency }).format(
			value.amount
		);
	}

	const tab = (on: boolean) =>
		`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
			on ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'
		}`;
</script>

{#if authState.isAuthenticated}
	<section class="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
		<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
			<!-- Scrolls inside itself rather than wrapping: five words in a row is
				 what a segmented control is, and at 390px it is a little wider than
				 the screen. -->
			<div class="-mx-1 flex overflow-x-auto px-1" role="group" aria-label={m.catalog_view_label()}>
				{#each ['', ...COLLECTION_VIEWS.filter((entry) => entry !== 'playset')] as const as option (option)}
					{@const on = view === option || (option === 'missing' && view === 'playset')}
					<button
						type="button"
						class={tab(on)}
						aria-pressed={on}
						onclick={() => (view = option === 'missing' && view === 'playset' ? 'playset' : option)}
					>
						{viewLabels()[option]}
						{#if option === 'lent' && summary && summary.lent > 0}
							<span class="ml-0.5 tabular-nums opacity-70">{summary.lent}</span>
						{:else if option === 'borrowed' && summary && summary.borrowed > 0}
							<span class="ml-0.5 tabular-nums opacity-70">{summary.borrowed}</span>
						{/if}
					</button>
				{/each}
			</div>

			<button
				type="button"
				class="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border px-2.5 py-1 text-xs font-medium sm:self-auto {collecting
					? 'border-primary bg-primary/10 text-primary'
					: 'border-border text-muted-foreground hover:text-foreground'}"
				aria-pressed={collecting}
				title={m.catalog_collect_mode_hint()}
				onclick={() => (collecting = !collecting)}
			>
				<Layers class="size-3.5" aria-hidden="true" />
				{m.catalog_collect_mode()}
			</button>
		</div>

		<!-- Two answers to "what am I missing": a collector wants one of each, a
			 player wants a playset. Asked here, under the choice it refines. -->
		{#if view === 'missing' || view === 'playset'}
			<div class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
				<span>{m.catalog_missing_for()}</span>
				<button
					type="button"
					class={tab(view === 'missing')}
					aria-pressed={view === 'missing'}
					onclick={() => (view = 'missing')}
				>
					{m.catalog_missing_collection()}
				</button>
				<button
					type="button"
					class={tab(view === 'playset')}
					aria-pressed={view === 'playset'}
					onclick={() => (view = 'playset')}
				>
					{m.catalog_missing_playset()}
				</button>
			</div>
		{/if}

		{#if collecting}
			<div class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
				<span>{m.catalog_collect_locale()}</span>
				{#each COPY_LOCALES as locale (locale ?? '')}
					<button
						type="button"
						class={tab(collectionLocaleState.locale === locale)}
						aria-pressed={collectionLocaleState.locale === locale}
						onclick={() => collectionLocaleState.set(locale)}
					>
						{copyLocaleLabel(locale)}
					</button>
				{/each}
			</div>
		{/if}

		{#if summary}
			<p class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
				<span>{m.collection_summary_copies({ count: summary.copies })}</span>
				<span>{m.collection_summary_cards({ count: summary.cards })}</span>
				{#if summary.value}
					<span>
						{m.collection_summary_value({ value: money(summary.value) })}
						{#if summary.unpriced > 0}
							<span class="opacity-70">
								({m.collection_summary_unpriced({ count: summary.unpriced })})
							</span>
						{/if}
					</span>
				{/if}
				{#if summary.lent > 0}
					<span class="inline-flex items-center gap-1">
						<HandCoins class="size-3.5" aria-hidden="true" />
						{m.collection_summary_lent({ count: summary.lent })}
					</span>
				{/if}
				{#if summary.borrowed > 0}
					<span>{m.collection_summary_borrowed({ count: summary.borrowed })}</span>
				{/if}
				{#if summary.overdue > 0}
					<span class="inline-flex items-center gap-1 text-warning">
						<TriangleAlert class="size-3.5" aria-hidden="true" />
						{m.collection_summary_overdue({ count: summary.overdue })}
					</span>
				{/if}
			</p>

			{#if progress && progress.total > 0}
				<!-- Magnitude, so a bar over primary rather than an aspect hue. -->
				<div class="flex items-center gap-2 text-xs text-muted-foreground">
					<span class="min-w-0 truncate">
						{m.collection_set_progress({
							set: progress.name ?? progress.set,
							owned: progress.owned,
							total: progress.total
						})}
					</span>
					<span class="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-muted">
						<span
							class="block h-full rounded-full bg-primary"
							style:width={`${Math.round((progress.owned / progress.total) * 100)}%`}
						></span>
					</span>
					<span class="shrink-0 tabular-nums">
						{Math.round((progress.owned / progress.total) * 100)}%
					</span>
				</div>
			{/if}
		{/if}
	</section>
{:else}
	<SignInPrompt message={m.catalog_needs_account_hint()} />
{/if}
