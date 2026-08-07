<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { JOB_STATUS_ICON, JOB_STATUS_ICON_CLASS, JOB_STATUS_VARIANT } from '$lib/job-status';
	import { jobLabel } from '$lib/job-name';
	import Card from '$lib/components/common/Card.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import JsonTree from '$lib/components/common/JsonTree.svelte';
	import type { JobRunStatus } from '$shared/job_runs';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	type ShowResponse = Registry['jobRuns.job_runs.show']['types']['response'];
	type JobRun = ShowResponse['data'];

	const id = Number(page.params.id);

	let jobRun = $state<JobRun | null>(null);
	let loadError = $state(false);

	$effect(() => {
		api
			.request('jobRuns.job_runs.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = true;
					return;
				}
				jobRun = result.data;
			});
	});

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

	function fmtDuration(ms: number | null): string {
		if (ms === null) return '—';
		if (ms < 1000) return `${ms} ms`;
		const totalSeconds = Math.round(ms / 1000);
		if (totalSeconds < 60) return `${totalSeconds}s`;
		const minutes = Math.floor(totalSeconds / 60);
		const seconds = totalSeconds % 60;
		return `${minutes}m ${seconds}s`;
	}
</script>

<!-- A snippet rather than inline markup: {@const} is only legal as the direct
	 child of a block, and the badge sits inside a <dd>. -->
{#snippet statusBadge(status: JobRunStatus)}
	{@const StatusIcon = JOB_STATUS_ICON[status]}
	<Badge variant={JOB_STATUS_VARIANT[status]}>
		<StatusIcon class={JOB_STATUS_ICON_CLASS[status]} aria-hidden="true" />
		{statusLabel[status]}
	</Badge>
{/snippet}

<div class="mx-auto flex max-w-2xl flex-col gap-6">
	<div class="flex flex-col gap-1">
		<a
			href={resolve('/jobs')}
			class="inline-flex w-fit items-center gap-1 text-sm text-primary hover:underline"
		>
			<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
			{m.jobs_back()}
		</a>
		<PageTitle title={m.jobs_detail_title()} />
	</div>

	<Card>
		{#if loadError}
			<p class="text-sm text-destructive">{m.common_error_loading()}</p>
		{:else if jobRun}
			<dl class="flex flex-col gap-3 text-sm">
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_job_id()}</dt>
					<dd>{jobRun.jobId}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_job_name()}</dt>
					<dd>{jobLabel(jobRun.jobName)}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_queue()}</dt>
					<dd>{jobRun.queue}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_status()}</dt>
					<dd>{@render statusBadge(jobRun.status)}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_attempt()}</dt>
					<dd>{jobRun.attempt}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_started_at()}</dt>
					<dd>{fmtDate(jobRun.startedAt)}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_finished_at()}</dt>
					<dd>{fmtDate(jobRun.finishedAt)}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_duration()}</dt>
					<dd>{fmtDuration(jobRun.durationMs)}</dd>
				</div>
				{#if jobRun.error}
					<div class="flex flex-col gap-1">
						<dt class="text-muted-foreground">{m.jobs_error()}</dt>
						<dd
							class="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap"
						>
							{jobRun.error}
						</dd>
					</div>
				{/if}
				{#if jobRun.payload}
					<div class="flex flex-col gap-1">
						<dt class="text-muted-foreground">{m.jobs_payload()}</dt>
						<dd class="overflow-x-auto rounded-md bg-muted p-3">
							<JsonTree value={jobRun.payload} />
						</dd>
					</div>
				{/if}
				{#if jobRun.result}
					<div class="flex flex-col gap-1">
						<dt class="text-muted-foreground">{m.jobs_result()}</dt>
						<dd class="overflow-x-auto rounded-md bg-muted p-3">
							<JsonTree value={jobRun.result} />
						</dd>
					</div>
				{/if}
			</dl>
		{:else}
			<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
		{/if}
	</Card>
</div>
