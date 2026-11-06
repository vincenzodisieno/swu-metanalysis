<script lang="ts">
	import { untrack } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import CardCatalog from '$lib/components/cards/CardCatalog.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);

	let catalog = $state<ReturnType<typeof CardCatalog>>();

	// SvelteKit reads snapshots off the page only; the grid lives in the catalog.
	export const snapshot = {
		capture: () => catalog?.snapshot.capture(),
		restore: (value: Parameters<ReturnType<typeof CardCatalog>['snapshot']['restore']>[0]) =>
			value && catalog?.snapshot.restore(value)
	};
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.catalog_title()} subtitle={m.catalog_subtitle()} />

	<CardCatalog bind:this={catalog} seed={server.seed} seedSets={server.sets} />
</div>
