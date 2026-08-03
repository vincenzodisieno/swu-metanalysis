<script lang="ts">
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import JsonTree from '$lib/components/common/JsonTree.svelte';
	import type { JobRunStatus } from '$shared/job_runs';
	import type { BadgeVariant } from '$lib/components/common/Badge.svelte';
	import type { Registry } from '$api-registry/schema';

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

	const statusVariant = {
		queued: 'secondary',
		running: 'warning',
		completed: 'success',
		failed: 'destructive'
	} satisfies Record<JobRunStatus, BadgeVariant>;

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

<div class="mx-auto flex max-w-2xl flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.jobs_detail_title()}</h1>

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
					<dd>{jobRun.jobName}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_queue()}</dt>
					<dd>{jobRun.queue}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.jobs_status()}</dt>
					<dd>
						<Badge variant={statusVariant[jobRun.status]}>{statusLabel[jobRun.status]}</Badge>
					</dd>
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
