<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { localizeHref } from '$lib/paraglide/runtime';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import ErrorList from '$lib/components/usage/ErrorList.svelte';
	import RankedList, { type Ranked } from '$lib/components/usage/RankedList.svelte';
	import { formatCount } from '$lib/utils';
	import { AUDIENCES, type Audience } from '$shared/usage';
	import type { Registry } from '$api-registry/schema';
	import { decimal } from '$lib/figures';

	type Report = Registry['usage.usage.index']['types']['response']['data'];

	const WINDOWS = [
		{ id: '7', label: m.usage_days_7() },
		{ id: '30', label: m.usage_days_30() },
		{ id: '90', label: m.usage_days_90() }
	];
	const AUDIENCE_LABELS: Record<Audience, () => string> = {
		visitor: m.usage_audience_visitor,
		member: m.usage_audience_member,
		admin: m.usage_audience_admin
	};
	const EVERYONE = '';
	const audiences = [
		{ value: EVERYONE, label: m.usage_audience_all() },
		...AUDIENCES.map((id) => ({ value: id, label: AUDIENCE_LABELS[id]() }))
	];

	let days = $state('30');
	let audience = $state(EVERYONE);
	let report = $state.raw<Report | null>(null);
	let failed = $state(false);

	$effect(() => {
		const query = {
			days: Number(days),
			audience: AUDIENCES.find((id) => id === audience)
		};
		let current = true;
		api
			.request('usage.usage.index', { query })
			.safe()
			.then(([result, error]) => {
				if (!current) return;
				failed = Boolean(error);
				report = error ? null : result.data;
			});
		return () => {
			current = false;
		};
	});

	const perVisit = (totals: Report['totals']) =>
		totals.visitors > 0 ? decimal(totals.views / totals.visitors) : '—';

	const figures = $derived.by(() => {
		if (!report) return [];
		const { totals, previous } = report;
		return [
			{
				label: m.usage_visitors(),
				value: formatCount(totals.visitors),
				before: formatCount(previous.visitors)
			},
			{
				label: m.usage_views(),
				value: formatCount(totals.views),
				before: formatCount(previous.views)
			},
			{ label: m.usage_per_visit(), value: perVisit(totals), before: perVisit(previous) },
			{ label: m.usage_phone(), value: `${totals.phone}%`, before: `${previous.phone}%` }
		];
	});

	const seconds = (milliseconds: number) => decimal(milliseconds / 1000);

	const lists: { title: string; rows: Ranked[] }[] = $derived.by(() => {
		if (!report) return [];
		return [
			{
				title: m.usage_pages(),
				rows: report.pages.map((page) => ({ name: page.route, count: page.visitors }))
			},
			{
				title: m.usage_addresses(),
				rows: report.addresses.map((page) => ({
					name: page.path,
					count: page.visitors,
					href: localizeHref(page.path)
				}))
			},
			{
				title: m.usage_features(),
				rows: report.features.map((feature) => ({
					name: [feature.name, feature.detail].filter(Boolean).join(' · '),
					count: feature.times
				}))
			},
			{
				title: m.usage_referrers(),
				rows: report.referrers.map((source) => ({ name: source.referrer, count: source.visitors }))
			},
			{
				title: m.usage_empty_searches(),
				rows: report.emptySearches.map((search) => ({ name: search.text, count: search.times }))
			},
			{
				title: m.usage_missing(),
				rows: report.missing.map((page) => ({ name: page.path, count: page.times }))
			},
			{
				title: m.usage_slow(),
				rows: report.slow.map((request) => ({
					name: request.route,
					count: request.times,
					note: m.usage_slow_detail({
						typical: seconds(request.typical),
						worst: seconds(request.worst)
					})
				}))
			}
		];
	});

	const help = [
		{ label: m.usage_help_visits_label(), note: m.usage_help_visits() },
		{ label: m.usage_help_errors_label(), note: m.usage_help_errors() },
		{ label: m.usage_help_slow_label(), note: m.usage_help_slow() }
	];
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.nav_usage()} {help}>
		{#snippet actions()}
			<Segmented
				label={m.usage_window()}
				segments={WINDOWS}
				value={days}
				onchange={(id) => (days = id)}
			/>
			<Select
				label={m.usage_audience()}
				options={audiences}
				value={audience}
				onchange={(id) => (audience = id)}
			/>
		{/snippet}
	</PageTitle>

	<ErrorList />

	{#if failed}
		<div class="rounded-lg border border-border bg-card px-4 py-8">
			<StateMessage state="error" />
		</div>
	{:else if !report}
		<Skeleton class="h-72 w-full rounded-lg" />
	{:else}
		<section class="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
			<dl class="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
				{#each figures as figure (figure.label)}
					<div>
						<dt class="text-[0.8125rem] text-muted-foreground">{figure.label}</dt>
						<dd class="font-display text-2xl leading-7 font-semibold tabular-nums">
							{figure.value}
						</dd>
						<dd class="text-sm text-muted-foreground tabular-nums">
							{m.usage_before({ value: figure.before })}
						</dd>
					</div>
				{/each}
			</dl>
			<TrendChart
				values={report.days.map((day) => day.visitors)}
				labels={report.days.map((day) => day.day)}
				format={(value) => formatCount(Math.round(value))}
				caption={m.usage_chart()}
				wide
			/>
		</section>

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			{#each lists as list (list.title)}
				<RankedList title={list.title} rows={list.rows} />
			{/each}
		</div>
	{/if}
</div>
