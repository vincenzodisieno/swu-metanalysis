<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { JOB_STATUS_ICON, JOB_STATUS_ICON_CLASS, JOB_STATUS_VARIANT } from '$lib/job-status';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { JobRunStatus } from '$shared/job_runs';
	import type { Registry } from '$api-registry/schema';

	type JobRun = Registry['jobRuns.job_runs.index']['types']['response']['data'][number];

	async function loadMoreJobRuns(startIndex: number, count: number): Promise<JobRun[]> {
		const nextPage = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('jobRuns.job_runs.index', { query: { page: nextPage, perPage: count } })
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
	{jobRun.jobName}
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
		<Button variant="ghost" size="sm" href={resolve('/(app)/jobs/[id]', { id: String(jobRun.id) })}>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex items-center justify-between">
		<PageTitle title={m.jobs_title()} />
		<Button href={resolve('/jobs/new')} size="sm">{m.jobs_new_title()}</Button>
	</div>

	<InfiniteTable
		columns={[
			{ key: 'jobName', header: m.jobs_column_job_name(), cell: jobNameCell },
			{ key: 'queue', header: m.jobs_column_queue(), cell: queueCell },
			{ key: 'status', header: m.jobs_column_status(), cell: statusCell },
			{ key: 'attempt', header: m.jobs_column_attempt(), cell: attemptCell },
			{
				key: 'startedAt',
				header: m.jobs_column_started_at(),
				cell: startedAtCell
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		loadMore={loadMoreJobRuns}
	/>
</div>
