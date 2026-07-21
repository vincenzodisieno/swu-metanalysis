<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Badge from '$lib/components/common/Badge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import { JOB_RUN_STATUSES, type JobRunStatus } from '$shared/job_runs';
	import type { BadgeVariant } from '$lib/components/common/Badge.svelte';

	/**
	 * Demo data for InfiniteTable: a never-ending generator, not the real
	 * job-runs API. Proves the virtual-scroll mechanism (DOM stays small no
	 * matter how far you scroll) before wiring it to a real paginated
	 * endpoint. Swap `loadMoreDummyJobRuns` for a real service call to use
	 * this for actual data.
	 */
	interface DummyJobRun {
		id: number;
		jobName: string;
		queue: string;
		status: JobRunStatus;
		attempt: number;
		startedAt: string;
	}

	const JOB_NAMES = [
		'send_email',
		'generate_report',
		'sync_inventory',
		'cleanup_tmp',
		'process_upload'
	];
	const QUEUES = ['default', 'emails', 'reports'];

	function generateDummyJobRun(id: number): DummyJobRun {
		return {
			id,
			jobName: JOB_NAMES[id % JOB_NAMES.length],
			queue: QUEUES[id % QUEUES.length],
			status: JOB_RUN_STATUSES[Math.floor(Math.random() * JOB_RUN_STATUSES.length)],
			attempt: 1 + Math.floor(Math.random() * 3),
			startedAt: new Date(Date.now() - id * 60_000).toISOString()
		};
	}

	async function loadMoreDummyJobRuns(startIndex: number, count: number): Promise<DummyJobRun[]> {
		await new Promise((resolve) => setTimeout(resolve, 400));
		return Array.from({ length: count }, (_, i) => generateDummyJobRun(startIndex + i + 1));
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

{#snippet jobNameCell(jobRun: DummyJobRun)}
	{jobRun.jobName}
{/snippet}

{#snippet queueCell(jobRun: DummyJobRun)}
	{jobRun.queue}
{/snippet}

{#snippet statusCell(jobRun: DummyJobRun)}
	<Badge variant={statusVariant[jobRun.status]}>{statusLabel[jobRun.status]}</Badge>
{/snippet}

{#snippet attemptCell(jobRun: DummyJobRun)}
	{jobRun.attempt}
{/snippet}

{#snippet startedAtCell(jobRun: DummyJobRun)}
	{jobRun.startedAt}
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
		loadMore={loadMoreDummyJobRuns}
	/>
</div>
