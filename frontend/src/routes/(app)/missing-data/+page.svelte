<script lang="ts">
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import { toastState } from '$lib/toast.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['missing_data.missing_data.index']['types']['response'];

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let repairing = $state<string | null>(null);
	/** Days already queued this visit, so a second click cannot double a job. */
	let queued = $state<string[]>([]);
	let nonce = $state(0);

	$effect(() => {
		const attempt = nonce;

		api
			.request('missing_data.missing_data.index', {})
			.safe()
			.then(([result, error]) => {
				if (attempt !== nonce) return;
				loading = false;
				loadError = !!error;
				report = error ? null : (result as Report);
			});
	});

	async function repair(date: string) {
		if (repairing !== null || queued.includes(date)) return;
		repairing = date;

		const [, error] = await api
			.request('missing_data.missing_data.repair', { body: { date } })
			.safe();

		repairing = null;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}
		queued = [...queued, date];
		toastState.success(m.missing_repair_queued({ date: formatDate(date) }));
	}
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.missing_title()} />

	<p class="max-w-prose text-sm text-muted-foreground">{m.missing_intro()}</p>

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if loading || !report}
		<Card><Skeleton class="h-24 w-full" /></Card>
	{:else}
		<!-- Three counts and not one: the remedies differ, and only the first is
			 ours to apply. A single "missing data" number would suggest the last
			 one is a job somebody forgot to run. -->
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<Card>
				<Stat label={m.missing_broken_label()} value={String(report.data.brokenDecklists)} />
				<p class="mt-1 text-xs text-muted-foreground">
					{m.missing_broken_hint({ days: report.data.brokenDays })}
				</p>
			</Card>
			<Card>
				<Stat label={m.missing_standings_label()} value={String(report.data.withoutStandings)} />
				<p class="mt-1 text-xs text-muted-foreground">{m.missing_standings_hint()}</p>
			</Card>
			<Card>
				<Stat label={m.missing_never_label()} value={String(report.data.neverPublished)} />
				<p class="mt-1 text-xs text-muted-foreground">{m.missing_never_hint()}</p>
			</Card>
		</div>

		{#if report.data.withoutStandings > 0}
			<Card>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="text-sm text-muted-foreground">{m.missing_standings_where()}</p>
					<Button variant="outline" size="sm" href={resolve('/organizers')}>
						{m.nav_organizers()}
					</Button>
				</div>
			</Card>
		{/if}

		{#if report.days.length > 0}
			<Card>
				<div class="flex flex-col gap-4">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="font-semibold">{m.missing_days_title()}</h2>
						<span class="text-xs text-muted-foreground">{m.missing_days_hint()}</span>
					</div>

					<div class="scrollbar-visible max-h-128 overflow-auto">
						<table class="w-full border-separate border-spacing-0 text-left text-sm">
							<thead
								class="sticky top-0 z-10 bg-muted text-muted-foreground [&_th]:bg-muted [&>tr>th]:border-b [&>tr>th]:border-border"
							>
								<tr>
									<th class="py-2 pr-4 font-medium">{m.tournaments_column_date()}</th>
									<th class="py-2 pr-4 font-medium">{m.missing_column_entries()}</th>
									<th class="py-2 pr-4 font-medium">{m.missing_column_tournaments()}</th>
									<th class="py-2 font-medium"></th>
								</tr>
							</thead>
							<tbody class="[&>tr+tr>td]:border-t [&>tr+tr>td]:border-t-border">
								{#each report.days as day (day.date)}
									<tr>
										<td class="py-2 pr-4 tabular-nums">{formatDate(day.date)}</td>
										<td class="py-2 pr-4 tabular-nums">{day.entries}</td>
										<td class="py-2 pr-4 text-muted-foreground tabular-nums">
											{day.tournaments}
										</td>
										<td class="py-2 text-right">
											{#if queued.includes(day.date)}
												<span class="text-xs text-success">{m.missing_repair_done()}</span>
											{:else}
												<Button
													variant="outline"
													size="sm"
													disabled={repairing !== null}
													onclick={() => repair(day.date)}
												>
													{#snippet leadingIcon()}
														<RefreshCw class="size-3.5" aria-hidden="true" />
													{/snippet}
													{m.missing_repair()}
												</Button>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>
			</Card>
		{/if}
	{/if}
</div>
