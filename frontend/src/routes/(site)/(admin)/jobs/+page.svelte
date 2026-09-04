<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { JOB_STATUS_ICON, JOB_STATUS_ICON_CLASS, JOB_STATUS_VARIANT } from '$lib/job-status';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createListQuery, type FilterDescriptor } from '$lib/list-query.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { JobRunStatus } from '$shared/job_runs';
	import { jobLabel, jobNameOptions } from '$lib/job-name';
	import type { Registry } from '$api-registry/schema';

	type JobRun = Registry['jobRuns.job_runs.index']['types']['response']['data'][number];

	const query = createListQuery();

	const filters: FilterDescriptor[] = [
		{
			field: 'jobName',
			label: m.filter_job(),
			type: 'autocomplete',
			options: jobNameOptions(),
			multiple: true
		},
		{ field: 'queue', label: m.filter_queue(), type: 'text' },
		{
			field: 'status',
			label: m.filter_status(),
			type: 'autocomplete',
			options: [
				{ value: 'queued', label: m.jobs_status_queued() },
				{ value: 'running', label: m.jobs_status_running() },
				{ value: 'completed', label: m.jobs_status_completed() },
				{ value: 'failed', label: m.jobs_status_failed() }
			],
			multiple: true
		}
	];

	async function loadMoreJobRuns(startIndex: number, count: number): Promise<JobRun[]> {
		const nextPage = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('jobRuns.job_runs.index', {
				query: { page: nextPage, perPage: count, q: query.param }
			})
			.safe();
		if (error) return [];
		return result.data;
	}

	const statusLabel = {
		queued: m.jobs_status_queued(),
		running: m.jobs_status_running(),
		completed: m.jobs_status_completed(),
		failed: m.jobs_status_failed()
	} satisfies Record<JobRunStatus, string>;

	function fmtDate(iso: string | null | undefined): string {
		if (!iso) return '—';
		const d = new Date(iso);
		return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
	}
</script>

{#snippet jobNameCell(jobRun: JobRun)}
	{jobLabel(jobRun.jobName)}
{/snippet}
{#snippet queueCell(jobRun: JobRun)}
	{jobRun.queue}
{/snippet}
{#snippet statusCell(jobRun: JobRun)}
	{@const StatusIcon = JOB_STATUS_ICON[jobRun.status]}
	<Badge variant={JOB_STATUS_VARIANT[jobRun.status]}>
		<StatusIcon class={JOB_STATUS_ICON_CLASS[jobRun.status]} aria-hidden="true" />
		{statusLabel[jobRun.status]}
	</Badge>
{/snippet}
{#snippet attemptCell(jobRun: JobRun)}
	{jobRun.attempt}
{/snippet}
{#snippet startedAtCell(jobRun: JobRun)}
	{fmtDate(jobRun.startedAt)}
{/snippet}
{#snippet viewCell(jobRun: JobRun)}
	<div class="flex justify-end">
		<Button
			variant="ghost"
			size="sm"
			href={resolve('/(site)/(admin)/jobs/[id]', { id: String(jobRun.id) })}
		>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<!-- Status first on a phone: this list is read to find out whether something
	 failed, and the badge is the answer. -->
{#snippet jobCard(jobRun: JobRun)}
	{@const StatusIcon = JOB_STATUS_ICON[jobRun.status]}
	<a
		href={resolve('/(site)/(admin)/jobs/[id]', { id: String(jobRun.id) })}
		class="flex flex-col gap-2 p-3"
	>
		<div class="flex items-start justify-between gap-3">
			<span class="min-w-0 truncate text-sm font-medium">{jobLabel(jobRun.jobName)}</span>
			<Badge variant={JOB_STATUS_VARIANT[jobRun.status]}>
				<StatusIcon class={JOB_STATUS_ICON_CLASS[jobRun.status]} aria-hidden="true" />
				{statusLabel[jobRun.status]}
			</Badge>
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
			<span class="tabular-nums">{fmtDate(jobRun.startedAt)}</span>
			<span>{jobRun.queue}</span>
			<span class="tabular-nums">
				{m.jobs_column_attempt()}
				<span class="text-foreground">{jobRun.attempt}</span>
			</span>
		</div>
	</a>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex items-center justify-between">
		<PageTitle title={m.jobs_title()} />
		<Button href={resolve('/jobs/new')} size="sm">{m.jobs_new_title()}</Button>
	</div>

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'jobName', header: m.jobs_column_job_name(), cell: jobNameCell, sortField: 'jobName' },
			{ key: 'queue', header: m.jobs_column_queue(), cell: queueCell, sortField: 'queue' },
			{ key: 'status', header: m.jobs_column_status(), cell: statusCell, sortField: 'status' },
			{ key: 'attempt', header: m.jobs_column_attempt(), cell: attemptCell, sortField: 'attempt' },
			{
				key: 'startedAt',
				header: m.jobs_column_started_at(),
				cell: startedAtCell,
				sortField: 'startedAt'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		loadMore={loadMoreJobRuns}
		resetKey={query.param}
		card={jobCard}
		cardHeight={84}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
