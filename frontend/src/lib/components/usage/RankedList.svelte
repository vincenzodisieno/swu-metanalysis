<script lang="ts" module>
	export type Ranked = { name: string; count: number; note?: string; href?: string };
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { formatCount } from '$lib/utils';

	/** The most of something, each with a bar as long as its share of the first. */
	let { title, rows }: { title: string; rows: Ranked[] } = $props();

	const peak = $derived(Math.max(1, ...rows.map((row) => row.count)));
</script>

<section class="flex min-w-0 flex-col gap-3">
	<h2 class="font-display text-lg font-semibold">{title}</h2>
	{#if rows.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-4 text-muted-foreground">
			{m.usage_nothing()}
		</p>
	{:else}
		<ol class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
			{#each rows as row (row.name)}
				<li class="relative">
					<span
						class="absolute inset-y-0 left-0 bg-primary/12"
						style="width: {(row.count / peak) * 100}%"
						aria-hidden="true"
					></span>
					<span class="relative flex min-h-9 items-center gap-3 px-3 py-1.5">
						<svelte:element
							this={row.href ? 'a' : 'span'}
							href={row.href}
							class="min-w-0 flex-1 truncate {row.href ? 'hover:underline' : ''}"
							title={row.name}
						>
							{row.name}
						</svelte:element>
						{#if row.note}
							<span class="shrink-0 text-sm text-muted-foreground tabular-nums">{row.note}</span>
						{/if}
						<span class="shrink-0 font-semibold tabular-nums">{formatCount(row.count)}</span>
					</span>
				</li>
			{/each}
		</ol>
	{/if}
</section>
