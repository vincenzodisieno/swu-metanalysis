<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { toastState } from '$lib/toast.svelte';
	import { formatDateTime } from '$lib/utils';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['usage.error_reports.index']['types']['response']['data'][number];

	/** What is broken and not yet fixed, the latest first, ready to be handed to whoever fixes it. */
	let reports = $state<Report[] | null>(null);
	let failed = $state(false);

	const SOURCES: Record<string, () => string> = {
		browser: m.usage_source_browser,
		render: m.usage_source_render,
		api: m.usage_source_api
	};

	$effect(() => {
		api
			.request('usage.error_reports.index', {})
			.safe()
			.then(([result, error]) => {
				failed = Boolean(error);
				reports = error ? null : result.data;
			});
	});

	async function resolve(report: Report) {
		const [, error] = await api
			.request('usage.error_reports.resolve', { params: { id: report.id } })
			.safe();
		if (error) toastState.error(m.common_error_generic());
		else reports = (reports ?? []).filter((other) => other.id !== report.id);
	}

	async function copy(chosen: Report[]) {
		await navigator.clipboard.writeText(chosen.map(asText).join('\n\n---\n\n'));
		toastState.success(m.usage_errors_copied());
	}

	/** Everything somebody needs to look for the cause, in one paste. */
	const asText = (report: Report) =>
		[
			`${report.source}: ${report.message}`,
			`route: ${report.route ?? '-'}`,
			`path: ${report.path ?? '-'}`,
			`occurrences: ${report.occurrences}, first ${report.firstSeenAt}, last ${report.lastSeenAt}`,
			`agent: ${report.agent ?? '-'}`,
			report.stack ?? ''
		].join('\n');

	const times = (count: number) =>
		count === 1 ? m.usage_errors_once() : m.usage_errors_times({ count });
</script>

<section class="flex flex-col gap-3">
	<div class="flex min-h-9 flex-wrap items-center justify-between gap-2">
		<h2 class="font-display text-lg font-semibold">
			{m.usage_errors_open()}
			{#if reports && reports.length > 0}
				<span class="ml-1 text-muted-foreground tabular-nums">{reports.length}</span>
			{/if}
		</h2>
		{#if reports && reports.length > 1}
			<Button variant="outline" size="sm" onclick={() => copy(reports ?? [])}>
				{#snippet leadingIcon()}<Copy class="size-4" aria-hidden="true" />{/snippet}
				{m.usage_errors_copy()}
			</Button>
		{/if}
	</div>

	{#if failed}
		<div class="rounded-lg border border-border bg-card px-4 py-6">
			<StateMessage state="error" />
		</div>
	{:else if !reports}
		<Skeleton class="h-24 w-full rounded-lg" />
	{:else if reports.length === 0}
		<p
			class="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground"
		>
			<Check class="size-4 shrink-0 text-success" aria-hidden="true" />
			{m.usage_errors_none()}
		</p>
	{:else}
		<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
			{#each reports as report (report.id)}
				<li>
					<details class="group">
						<summary
							class="flex cursor-pointer list-none items-start gap-3 px-3 py-2.5 hover:bg-accent/50 [&::-webkit-details-marker]:hidden"
						>
							<ChevronRight
								class="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
								aria-hidden="true"
							/>
							<span class="min-w-0 flex-1">
								<span class="line-clamp-2 font-medium break-words">{report.message}</span>
								<span
									class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"
								>
									<Badge variant="outline">{SOURCES[report.source]?.() ?? report.source}</Badge>
									<span class="break-all">{report.route}</span>
								</span>
							</span>
							<span class="shrink-0 text-right text-sm text-muted-foreground tabular-nums">
								<span class="block font-semibold text-foreground">{times(report.occurrences)}</span>
								{formatDateTime(report.lastSeenAt)}
							</span>
						</summary>
						<div class="flex flex-col gap-3 px-3 pb-3 sm:pl-10">
							<p class="text-sm break-all text-muted-foreground">
								{m.usage_errors_first({
									date: formatDateTime(report.firstSeenAt),
									path: report.path ?? '-'
								})}
							</p>
							{#if report.stack}
								<pre
									class="scrollbar-visible max-h-72 overflow-auto rounded-md bg-muted p-3 text-xs leading-relaxed">{report.stack}</pre>
							{/if}
							<div class="flex flex-wrap gap-2">
								<Button variant="outline" size="sm" onclick={() => resolve(report)}>
									{#snippet leadingIcon()}<Check class="size-4" aria-hidden="true" />{/snippet}
									{m.usage_errors_resolve()}
								</Button>
								<Button variant="outline" size="sm" onclick={() => copy([report])}>
									{#snippet leadingIcon()}<Copy class="size-4" aria-hidden="true" />{/snippet}
									{m.usage_errors_copy_one()}
								</Button>
							</div>
						</div>
					</details>
				</li>
			{/each}
		</ul>
	{/if}
</section>
