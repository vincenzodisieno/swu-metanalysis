<script lang="ts">
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Store from '@lucide/svelte/icons/store';
	import UserX from '@lucide/svelte/icons/user-x';
	import Wrench from '@lucide/svelte/icons/wrench';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import { toastState } from '$lib/toast.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { encodeListQuery } from '$shared/list_query';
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

	/** La giornata è una via verso i tornei che la compongono. */
	function tournamentsOn(date: string): string {
		const q = encodeListQuery({
			filters: [{ field: 'date', operator: 'between', value: [date, date] }],
			sort: [{ field: 'date', direction: 'desc' }]
		});
		return `${resolve('/tournaments')}?q=${encodeURIComponent(q)}`;
	}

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
		<!-- Una riga sola e tre voci, non tre schede uguali: sono lo stesso fatto
			 visto da tre lati, e incorniciarle separatamente le farebbe leggere come
			 tre sezioni indipendenti. Solo la prima ha un rimedio in questa pagina. -->
		<Card>
			<dl class="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-3">
				<div class="flex flex-col gap-1">
					<dt class="flex items-center gap-2 text-sm font-medium">
						<Wrench class="size-4 shrink-0 text-warning" aria-hidden="true" />
						{m.missing_broken_label()}
					</dt>
					<dd class="text-2xl font-semibold tabular-nums">{report.data.brokenDecklists}</dd>
					<dd class="text-xs text-muted-foreground">
						{m.missing_broken_hint({ days: report.data.brokenDays })}
					</dd>
				</div>
				<div class="flex flex-col gap-1">
					<dt class="flex items-center gap-2 text-sm font-medium">
						<Store class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						{m.missing_standings_label()}
					</dt>
					<dd class="text-2xl font-semibold tabular-nums">{report.data.withoutStandings}</dd>
					<dd class="text-xs text-muted-foreground">{m.missing_standings_hint()}</dd>
				</div>
				<div class="flex flex-col gap-1">
					<dt class="flex items-center gap-2 text-sm font-medium">
						<UserX class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						{m.missing_never_label()}
					</dt>
					<dd class="text-2xl font-semibold tabular-nums">{report.data.neverPublished}</dd>
					<dd class="text-xs text-muted-foreground">{m.missing_never_hint()}</dd>
				</div>
			</dl>
		</Card>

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
										<td class="py-2 pr-4 tabular-nums">
											<!-- eslint-disable svelte/no-navigation-without-resolve -- la rotta è risolta e la data va in query -->
											<a class="hover:underline" href={tournamentsOn(day.date)}>
												{formatDate(day.date)}
											</a>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
										</td>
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
