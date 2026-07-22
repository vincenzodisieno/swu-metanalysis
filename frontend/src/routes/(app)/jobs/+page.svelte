<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Badge from '$lib/components/common/Badge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import { jobRunsService } from '$lib/services/job-runs.service';
	import type { JobRunStatus } from '$shared/job_runs';
	import type { BadgeVariant } from '$lib/components/common/Badge.svelte';
	import type { Registry } from '$api-registry/schema';

	type IndexResponse = Registry['jobRuns.job_runs.index']['types']['response'];
	type JobRun = IndexResponse['data'][number];

	/**
	 * Feeds InfiniteTable from the real paginated job-runs endpoint. The table
	 * asks for a contiguous window (startIndex, count); since it always advances
	 * by a full page, startIndex / count maps cleanly to the 1-based page
	 * number. An empty batch (past the last page) signals the end.
	 */
	async function loadMoreJobRuns(startIndex: number, count: number): Promise<JobRun[]> {
		const nextPage = Math.floor(startIndex / count) + 1;
		const [result, error] = await jobRunsService.list({ page: nextPage, perPage: count });
		if (error) return [];
		return result.data;
	}

	const statusVariant = {
		running: 'warning',
		completed: 'success',
		failed: 'destructive'
	} satisfies Record<JobRunStatus, BadgeVariant>;

	const statusLabel = {
		running: m.jobs_status_running(),
		completed: m.jobs_status_completed(),
		failed: m.jobs_status_failed()
	} satisfies Record<JobRunStatus, string>;
</script>

{#snippet jobNameCell(jobRun: JobRun)}
	{jobRun.jobName}
{/snippet}

{#snippet queueCell(jobRun: JobRun)}
	{jobRun.queue}
{/snippet}

{#snippet statusCell(jobRun: JobRun)}
	<Badge variant={statusVariant[jobRun.status]}>{statusLabel[jobRun.status]}</Badge>
{/snippet}

{#snippet attemptCell(jobRun: JobRun)}
	{jobRun.attempt}
{/snippet}

{#snippet startedAtCell(jobRun: JobRun)}
	{jobRun.startedAt ?? '—'}
{/snippet}

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.jobs_title()}</h1>

	<InfiniteTable
		columns={[
			{ key: 'jobName', header: m.jobs_column_job_name(), cell: jobNameCell },
			{ key: 'queue', header: m.jobs_column_queue(), cell: queueCell },
			{ key: 'status', header: m.jobs_column_status(), cell: statusCell },
			{ key: 'attempt', header: m.jobs_column_attempt(), cell: attemptCell },
			{ key: 'startedAt', header: m.jobs_column_started_at(), cell: startedAtCell }
		]}
		loadMore={loadMoreJobRuns}
	/>
</div>
