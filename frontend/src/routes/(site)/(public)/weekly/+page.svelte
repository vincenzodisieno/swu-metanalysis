<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import WeekArchive from '$lib/components/meta/WeekArchive.svelte';
	import WeeklyReport from '$lib/components/meta/WeeklyReport.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="mx-auto flex w-full max-w-4xl flex-col gap-5">
	<PageTitle
		title={m.weekly_title()}
		subtitle={m.weekly_subtitle()}
		back={resolve('/meta')}
		backLabel={m.nav_meta_standings()}
	/>

	<MethodLinks
		topics={[
			{ topic: 'share', label: m.meta_share() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<!-- The report is the slowest answer the site computes. In a document it is
		 already settled; on a navigation the page draws now and this fills in.
		 See deferred. -->
	{#await data.view}
		<Skeleton class="h-96 w-full" />
	{:then view}
		{#if view.report}
			<WeeklyReport report={view.report} />
		{:else}
			<!-- No weeks at all is a young archive, not a broken page: it says so and
				 points at the standings, which exist from the first import. -->
			<Card><p class="text-sm text-muted-foreground">{m.weekly_empty()}</p></Card>
		{/if}

		<WeekArchive weeks={view.weeks} current={view.report?.week.start ?? null} />
	{/await}
</div>
