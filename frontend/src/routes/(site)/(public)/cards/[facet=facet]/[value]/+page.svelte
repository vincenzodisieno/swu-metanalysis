<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import CardCatalog from '$lib/components/cards/CardCatalog.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let catalog = $state<ReturnType<typeof CardCatalog>>();

	export const snapshot = {
		capture: () => catalog?.snapshot.capture(),
		restore: (value: Parameters<ReturnType<typeof CardCatalog>['snapshot']['restore']>[0]) =>
			value && catalog?.snapshot.restore(value)
	};
</script>

<div class="flex flex-col gap-6">
	<div class="flex flex-col gap-1">
		<a href={resolve('/(site)/(public)/cards')} class="text-xs text-primary hover:underline">
			{m.catalog_facet_all()}
		</a>
		<PageTitle title={data.meta.title} subtitle={data.meta.description} />
	</div>

	<!-- Keyed on the address: from one trait's page to another the locked filter
		 changes, and the catalog reads it once, when it is made. -->
	{#key `${data.facet}/${data.value}`}
		<CardCatalog bind:this={catalog} seed={data.seed} seedSets={data.sets} locked={data.locked} />
	{/key}
</div>
