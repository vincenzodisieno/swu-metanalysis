<script lang="ts">
	import Link from '@lucide/svelte/icons/link';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { formatDate } from '$lib/utils';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import type { Registry } from '$api-registry/schema';

	type Saved = Registry['saved_decks.decks.index']['types']['response']['data'][number];

	let decks = $state<Saved[] | null>(null);

	$effect(() => {
		void api
			.request('saved_decks.decks.index', {})
			.safe()
			.then(([result, error]) => (decks = error ? [] : result.data));
	});
</script>

<svelte:head><title>{m.lists_title()} · {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={m.lists_title()} subtitle={m.lists_subtitle()}>
		{#snippet actions()}
			<Button size="sm" href={resolve('/lists/import')}>{m.lists_import()}</Button>
		{/snippet}
	</PageTitle>

	{#if decks === null}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else if decks.length === 0}
		<Card>
			<p class="text-sm text-muted-foreground">{m.lists_empty()}</p>
		</Card>
	{:else}
		<Card padding={false}>
			<ul class="flex flex-col divide-y divide-border">
				{#each decks as deck (deck.id)}
					<li>
						<a
							href={resolve('/(site)/(admin)/lists/[id]', { id: String(deck.id) })}
							class="flex flex-col gap-0.5 px-4 py-3 hover:bg-accent/50 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
						>
							<span class="flex min-w-0 flex-col">
								<span class="truncate text-sm font-medium">{deck.name}</span>
								<span class="truncate text-xs text-muted-foreground">
									{[deck.leaderName, deck.baseName].filter(Boolean).join(' · ')}
								</span>
							</span>
							<span
								class="flex shrink-0 items-center gap-3 text-xs text-muted-foreground tabular-nums"
							>
								{#if deck.shareToken}
									<span class="inline-flex items-center gap-1 text-primary">
										<Link class="size-3.5" aria-hidden="true" />
										{m.lists_shared()}
									</span>
								{/if}
								<span>{m.lists_counts({ main: deck.mainCount, side: deck.sideCount })}</span>
								{#if deck.updatedAt}
									<span>{formatDate(deck.updatedAt)}</span>
								{/if}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</Card>
	{/if}
</div>
