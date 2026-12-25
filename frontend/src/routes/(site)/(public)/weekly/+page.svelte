<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import WeekArchive from '$lib/components/meta/WeekArchive.svelte';
	import WeeklyReport from '$lib/components/meta/WeeklyReport.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.weekly_title()}
		help={[
			{ label: m.weekly_movers(), note: m.weekly_movers_hint(), topic: 'share' },
			{ label: m.weekly_flow(), note: m.weekly_flow_hint() }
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
			<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
				{m.weekly_empty()}
			</p>
		{/if}

		<WeekArchive weeks={view.weeks} current={view.report?.week.start ?? null} />
	{/await}
</div>
