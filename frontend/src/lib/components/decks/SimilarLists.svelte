<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { place } from '$lib/figures';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Verdict = NonNullable<
		Registry['decks.decks.analyze']['types']['response']['data']['verdict']
	>;

	/** The registered lists closest to this one, and where they finished. */
	let { lists, mainCount }: { lists: Verdict['similar']['closest']; mainCount: number } = $props();
</script>

<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
	{#each lists as list (list.entryId)}
		<li>
			<a
				href={resolve('/(site)/(public)/entries/[id]', { id: String(list.entryId) })}
				class="flex items-center gap-3 px-3 py-2 hover:bg-accent/40"
			>
				<span class="w-12 shrink-0 font-display text-lg font-semibold tabular-nums">
					{place(list.rank)}
				</span>
				<span class="min-w-0 flex-1 leading-tight">
					<span class="block truncate text-sm font-medium">{list.playerName}</span>
					<span class="block truncate text-xs text-muted-foreground tabular-nums">
						{m.similar_event({
							event: list.tournamentName,
							players: list.players,
							date: formatDate(list.date)
						})}
					</span>
				</span>
				<span class="flex shrink-0 flex-col items-end leading-tight tabular-nums">
					<span class="text-sm font-medium">
						{m.similar_shared({ shared: list.shared, total: mainCount })}
					</span>
					<span class="text-xs text-muted-foreground">
						{list.wins}-{list.losses}{list.draws > 0 ? `-${list.draws}` : ''}
					</span>
				</span>
			</a>
		</li>
	{:else}
		<li class="px-3 py-6 text-sm text-muted-foreground">{m.common_no_results()}</li>
	{/each}
</ul>
