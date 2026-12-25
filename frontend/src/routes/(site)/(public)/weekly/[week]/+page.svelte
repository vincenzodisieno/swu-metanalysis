<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import WeekArchive from '$lib/components/meta/WeekArchive.svelte';
	import WeeklyReport from '$lib/components/meta/WeeklyReport.svelte';
	import { formatDate } from '$lib/utils';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="flex flex-col gap-5">
	<PageTitle
		title={data.weekend
			? m.weekly_week_of({ weekend: formatDate(data.weekend) })
			: m.weekly_title()}
		back={resolve('/(site)/(public)/weekly')}
		backLabel={m.weekly_title()}
		help={[
			{ label: m.weekly_movers(), note: m.weekly_movers_hint(), topic: 'share' },
			{ label: m.weekly_flow(), note: m.weekly_flow_hint() }
		]}
	/>

	<!-- A named week is always waited for - it is the page that can answer 404 -
		 so this block renders straight through; the shape is shared with the
		 index, which does not wait. -->
	{#await data.view}
		<Skeleton class="h-96 w-full" />
	{:then view}
		{#if view.report}
			<WeeklyReport report={view.report} />
		{/if}

		<WeekArchive weeks={view.weeks} current={view.report?.week.start ?? null} />
	{/await}
</div>
