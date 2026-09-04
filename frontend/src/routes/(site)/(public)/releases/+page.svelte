<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import ReleaseNotes from '$lib/components/releases/ReleaseNotes.svelte';
	import { sectionsFor } from '$lib/releases.svelte';
	import type { PageProps } from './$types';
	import { formatDate } from '$lib/utils';

	let { data }: PageProps = $props();

	/*
	 * Fetched by the server load. The notes do not change while they are being
	 * read - a new version arrives with a deploy, which ends the session - so
	 * there is nothing here to wait for and nothing to re-fetch.
	 */
	const releases = $derived(data.releases ?? []);
	const loadError = $derived(data.releases === null);
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.releases_title()} subtitle={m.releases_subtitle()} />

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if releases.length === 0}
		<Card><p class="text-sm text-muted-foreground">{m.releases_empty()}</p></Card>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each releases as release (release.id)}
				<li>
					<Card>
						<div class="flex flex-col gap-3">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<h2 class="font-semibold">
									{m.releases_version({ version: release.version })}
								</h2>
								<span class="text-xs text-muted-foreground tabular-nums">
									{formatDate(release.releasedOn)}
								</span>
							</div>
							<ReleaseNotes sections={sectionsFor(release)} />
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{/if}
</div>
