<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import DeckAnalysisView from '$lib/components/decks/DeckAnalysisView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<!-- Meant for whoever the link was sent to; see the load. -->
<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={data.shared.name} subtitle={m.shared_list_subtitle()} />
	<DeckAnalysisView analysis={data.shared.analysis} name={data.shared.name} />
	<p class="text-sm text-muted-foreground">
		{m.shared_list_own()}
		<a href={resolve('/lists/import')} class="text-primary hover:underline">{m.nav_import_list()}</a
		>
	</p>
</div>
