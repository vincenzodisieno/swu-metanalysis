<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import ReleaseNotes from '$lib/components/releases/ReleaseNotes.svelte';
	import { sectionsFor, type Release } from '$lib/releases.svelte';
	import { formatDate } from '$lib/utils';

	let releases = $state<Release[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	/** Deep enough that the whole history of the app fits on one screenful of scroll. */
	const PER_PAGE = 50;

	$effect(() => {
		api
			.request('releases.releases.index', { query: { perPage: PER_PAGE } })
			.safe()
			.then(([result, error]) => {
				loadError = error !== null;
				releases = error ? [] : result.data;
				loading = false;
			});
	});
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.releases_title()} subtitle={m.releases_subtitle()} />

	{#if loading}
		<ul class="flex flex-col gap-3">
			{#each { length: 3 }, row (row)}
				<li>
					<Card>
						<div class="flex flex-col gap-2">
							<Skeleton class="h-4 w-2/5" />
							<Skeleton class="h-3 w-4/5" />
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{:else if loadError}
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
