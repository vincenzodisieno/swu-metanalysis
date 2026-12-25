<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import ReleaseNotes from '$lib/components/releases/ReleaseNotes.svelte';
	import { sectionsFor } from '$lib/releases.svelte';
	import { formatDate } from '$lib/utils';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const releases = $derived(data.releases ?? []);
	const loadError = $derived(data.releases === null);

	/** Read in full; the rest are looked up, not read, and wait behind their number. */
	const OPEN = 3;

	/** What a closed version was about: the names its entries open with. */
	function headlinesOf(release: (typeof releases)[number]): string {
		const names: string[] = [];
		for (const section of sectionsFor(release)) {
			for (const item of section.items) {
				const name = item.match(/^\*\*(.+?)\*\*/)?.[1];
				if (name) names.push(name.replace(/[.:]$/, ''));
			}
		}
		return names.join(' · ');
	}
</script>

<div class="flex max-w-3xl flex-col gap-5">
	<PageTitle title={m.releases_title()} />

	{#if loadError || releases.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
			{loadError ? m.common_error_loading() : m.releases_empty()}
		</p>
	{:else}
		<div class="divide-y divide-border/60 rounded-lg border border-border bg-card">
			{#each releases as release, index (release.id)}
				<details class="group px-4 py-3" open={index < OPEN}>
					<summary
						class="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden"
					>
						<span class="flex min-w-0 flex-1 flex-col leading-tight">
							<span class="flex items-baseline gap-2">
								<span class="font-display text-lg font-semibold">{release.version}</span>
								<span class="text-xs text-muted-foreground tabular-nums">
									{formatDate(release.releasedOn)}
								</span>
							</span>
							<span class="truncate text-sm text-muted-foreground group-open:hidden">
								{headlinesOf(release)}
							</span>
						</span>
						<ChevronDown
							class="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
							aria-hidden="true"
						/>
					</summary>
					<div class="pt-3 pb-1"><ReleaseNotes sections={sectionsFor(release)} /></div>
				</details>
			{/each}
		</div>
	{/if}
</div>
