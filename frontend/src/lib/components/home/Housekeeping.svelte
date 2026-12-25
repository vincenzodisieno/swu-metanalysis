<script lang="ts">
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { jobLabel } from '$lib/job-name';
	import { permissionsState } from '$lib/permissions.svelte';
	import { formatDateTime } from '$lib/utils';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import type { Registry } from '$api-registry/schema';

	type JobRun = Registry['jobRuns.job_runs.index']['types']['response']['data'][number];
	type Unresolved = Registry['cards.cards.unresolved']['types']['response']['data'][number];

	/**
	 * What needs a hand, for the accounts that have one to give. Whoever cannot fix a
	 * failed import does not need to be told about one, so readers never see this row.
	 */
	const canSeeJobs = $derived(permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW));
	const canAuditCards = $derived(permissionsState.has(PERMISSION_SLUGS.CARDS_AUDIT));

	let lastRun = $state<JobRun | null>(null);
	let unresolved = $state<Unresolved[] | null>(null);

	$effect(() => {
		if (!canSeeJobs) return;
		api
			.request('jobRuns.job_runs.index', { query: { perPage: 1 } })
			.safe()
			.then(([result, error]) => {
				lastRun = error ? null : (result.data[0] ?? null);
			});
	});

	$effect(() => {
		if (!canAuditCards) return;
		api
			.request('cards.cards.unresolved', {})
			.safe()
			.then(([result, error]) => {
				unresolved = error ? null : result.data;
			});
	});

	const RUN_TONE: Record<string, string> = {
		failed: 'text-destructive',
		completed: 'text-success'
	};

	const ROW_CLASS =
		'flex min-h-11 flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm hover:bg-accent/40';
</script>

{#if canSeeJobs || canAuditCards}
	<section class="flex flex-col gap-1.5">
		<h2 class="font-display text-lg font-semibold">{m.home_housekeeping()}</h2>
		<div class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
			{#if canSeeJobs}
				<a href={resolve('/jobs')} class={ROW_CLASS}>
					<span class="font-medium">{m.dashboard_last_import()}</span>
					{#if lastRun}
						<span class="text-muted-foreground">{jobLabel(lastRun.jobName)}</span>
						<span class={RUN_TONE[lastRun.status] ?? 'text-muted-foreground'}>{lastRun.status}</span
						>
						<span class="ml-auto text-xs text-muted-foreground tabular-nums">
							{formatDateTime(lastRun.finishedAt ?? lastRun.startedAt, getLocale())}
						</span>
					{:else}
						<span class="text-muted-foreground">{m.dashboard_no_runs()}</span>
					{/if}
				</a>
			{/if}
			{#if canAuditCards && unresolved}
				<a href={resolve('/unresolved-cards')} class={ROW_CLASS}>
					<span class="font-medium">{m.dashboard_unresolved()}</span>
					<span class={unresolved.length === 0 ? 'text-muted-foreground' : 'text-warning'}>
						{m.dashboard_unresolved_count({ count: unresolved.length })}
					</span>
				</a>
			{/if}
		</div>
	</section>
{/if}
