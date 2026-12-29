<script lang="ts" module>
	export type ScoredRow = {
		key: string;
		href: string | null;
		detail: string;
		/** Over games; null where none was won or lost. */
		percent: number | null;
		deck?: { leader: string; base: string; aspect: string | null };
		player?: { name: string; src: string | null };
	};

	/** Coloured from about two matches won in three, or lost. */
	export const rateTone = (percent: number | null) => {
		if (percent === null) return '';
		return percent >= 53.5 ? 'text-success' : percent <= 46.5 ? 'text-destructive' : '';
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { percent } from '$lib/figures';

	/** Decks played, decks faced and people faced: a name, a count and how it went. */
	interface Props {
		title: string;
		rows: ScoredRow[] | null;
	}

	let { title, rows }: Props = $props();

	let showAll = $state(false);
	const ROWS = 6;
	const shown = $derived(showAll ? (rows ?? []) : (rows ?? []).slice(0, ROWS));
</script>

{#if rows === null || rows.length > 0}
	<section class="flex min-w-0 flex-col gap-2">
		<h2 class="font-display text-lg font-semibold">{title}</h2>
		<div class="overflow-hidden rounded-lg border border-border bg-card">
			{#if rows === null}
				{#each { length: ROWS }, row (row)}
					<div class="px-3 py-1.5"><Skeleton class="h-9 w-full" /></div>
				{/each}
			{:else}
				<ul class="divide-y divide-border/60">
					{#each shown as row (row.key)}
						<li>
							<!-- eslint-disable svelte/no-navigation-without-resolve -- the page resolves its own links -->
							<svelte:element
								this={row.href ? 'a' : 'div'}
								href={row.href ?? undefined}
								class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
							>
								{#if row.deck}
									<DeckName {...row.deck} subtitle={false} class="flex-1" />
								{:else if row.player}
									<PlayerAvatar name={row.player.name} src={row.player.src} />
									<span class="min-w-0 flex-1 truncate font-medium">{row.player.name}</span>
								{/if}
								<span class="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
									{row.detail}
								</span>
								<span
									class="w-12 shrink-0 text-right font-semibold tabular-nums {rateTone(
										row.percent
									)}"
								>
									{percent(row.percent, 0)}
								</span>
							</svelte:element>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</li>
					{/each}
				</ul>
			{/if}
		</div>
		{#if rows && shown.length < rows.length}
			<div>
				<Button variant="ghost" size="sm" onclick={() => (showAll = true)}>
					{m.players_insights_more({ count: rows.length - shown.length })}
				</Button>
			</div>
		{/if}
	</section>
{/if}
