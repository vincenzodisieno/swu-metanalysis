<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { jobDefinitionLabel, jobFieldHint, jobFieldLabel } from '$lib/job-definitions';
	import { api } from '$lib/services/client';
	import { toastState } from '$lib/toast.svelte';
	import { trackJob } from '$lib/jobs.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CronBuilder from '$lib/components/common/CronBuilder.svelte';
	import { describeCron } from '$lib/cron';
	import { jobLabel } from '$lib/job-name';
	import { formatDateTime } from '$lib/utils';
	import { getLocale } from '$lib/paraglide/runtime';
	import Input from '$lib/components/common/Input.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import DatePicker from '$lib/components/common/DatePicker.svelte';
	import DateRangePicker from '$lib/components/common/DateRangePicker.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	type JobDefinition = Registry['jobs.jobs.definitions']['types']['response']['data'][number];
	type Schedule = Registry['jobs.jobs.index_schedules']['types']['response']['data'][number];

	let definitions = $state<JobDefinition[]>([]);
	let selectedDefinitions = $state<JobDefinition[]>([]);
	let values = $state<Record<string, string>>({});
	let running = $state(false);

	let cron = $state('0 6 * * *');
	/**
	 * The reader's own timezone, filled in for them.
	 *
	 * Left blank the queue stores UTC, not the server's zone - which is how a
	 * schedule written as 06:00 fired at 08:00 in Rome, two hours off with
	 * nothing on screen saying so. Prefilling makes the common case right and
	 * turns the field into a deliberate choice rather than a trap.
	 */
	let timezone = $state('');

	/**
	 * What tells two schedules of one job apart.
	 *
	 * The queue ids a schedule by the job's name unless told otherwise, so a daily
	 * import and a weekly catch-up used to be the same schedule - the second one
	 * saved replaced the first without a word.
	 */
	let scheduleLabel = $state('');

	/** The id is `<job key>:<slug>`; only the slug is worth showing. */
	const scheduleSuffix = (id: string) => (id.includes(':') ? id.slice(id.indexOf(':') + 1) : '');

	$effect(() => {
		if (!browser || timezone !== '') return;
		untrack(() => {
			timezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
		});
	});
	let scheduling = $state(false);

	let schedules = $state<Schedule[]>([]);

	const selected = $derived(selectedDefinitions[0] ?? null);
	const selectedKey = $derived(selected?.key ?? '');

	async function loadDefinitions() {
		const [result, error] = await api.request('jobs.jobs.definitions', {}).safe();
		if (error) return;
		definitions = result.data;
		if (selectedDefinitions.length === 0 && definitions.length > 0) {
			selectedDefinitions = [definitions[0]];
		}
	}

	async function searchDefinitions(search: string): Promise<JobDefinition[]> {
		const needle = search.trim().toLowerCase();
		return definitions.filter((definition) =>
			jobDefinitionLabel(definition.key, definition.label).toLowerCase().includes(needle)
		);
	}

	async function loadSchedules() {
		const [result, error] = await api.request('jobs.jobs.index_schedules', {}).safe();
		if (!error) schedules = result.data;
	}

	$effect(() => {
		loadDefinitions();
		loadSchedules();
	});

	$effect(() => {
		const fields = selected?.fields ?? [];
		const init: Record<string, string> = {};
		for (const field of fields) {
			if (field.type === 'daterange') {
				init.dateFrom = '';
				init.dateTo = '';
			} else {
				init[field.name] = '';
			}
		}
		values = init;
	});

	function buildPayload(): Record<string, string> {
		const payload: Record<string, string> = {};
		for (const field of selected?.fields ?? []) {
			if (field.type === 'daterange') {
				const fromValue = values.dateFrom?.trim();
				const toValue = values.dateTo?.trim();
				if (fromValue) payload.dateFrom = fromValue;
				if (toValue) payload.dateTo = toValue;
				continue;
			}
			const value = values[field.name]?.trim();
			if (value) payload[field.name] = value;
		}
		return payload;
	}

	async function runNow() {
		running = true;
		const [result, error] = await api
			.request('jobs.jobs.dispatch', { body: { key: selectedKey, payload: buildPayload() } })
			.safe();
		running = false;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}
		// The stream would say the same thing a moment later, but only if it is
		// connected - see trackJob.
		if (result.jobId) {
			trackJob(result.jobId, selected ? jobDefinitionLabel(selected.key, selected.label) : '');
		}
	}

	async function createSchedule() {
		scheduling = true;
		const [, error] = await api
			.request('jobs.jobs.store_schedule', {
				body: {
					key: selectedKey,
					cron,
					timezone: timezone || undefined,
					label: scheduleLabel.trim() || undefined,
					payload: buildPayload()
				}
			})
			.safe();
		scheduling = false;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}
		toastState.success(m.toast_schedule_created());
		await loadSchedules();
	}

	async function removeSchedule(id: string) {
		const [, error] = await api.request('jobs.jobs.destroy_schedule', { params: { id } }).safe();
		if (error) toastState.error(m.common_error_generic());
		else {
			toastState.success(m.toast_schedule_deleted());
			await loadSchedules();
		}
	}
</script>

<div class="mx-auto flex max-w-2xl flex-col gap-6">
	<PageTitle title={m.jobs_new_title()} back={resolve('/jobs')} backLabel={m.jobs_back()} />

	<Card>
		<div class="flex flex-col gap-4">
			<Autocomplete
				label={m.jobs_select()}
				bind:selected={selectedDefinitions}
				fetcher={searchDefinitions}
				getId={(definition) => definition.key}
				getLabel={(definition) => jobDefinitionLabel(definition.key, definition.label)}
				placeholder={m.jobs_select()}
				single
			/>

			{#if selected && selected.fields.length > 0}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					{#each selected.fields as field (field.name)}
						{#if field.type === 'daterange'}
							<DateRangePicker
								label={jobFieldLabel(field.name, field.label)}
								placeholder={field.placeholder}
								hint={jobFieldHint(selected.key, field.name, field.hint)}
								bind:from={values.dateFrom}
								bind:to={values.dateTo}
							/>
						{:else if field.type === 'date'}
							<DatePicker
								label={jobFieldLabel(field.name, field.label)}
								placeholder={field.placeholder}
								hint={jobFieldHint(selected.key, field.name, field.hint)}
								bind:value={values[field.name]}
							/>
						{:else}
							<Input
								label={jobFieldLabel(field.name, field.label)}
								type="text"
								placeholder={field.placeholder}
								hint={jobFieldHint(selected.key, field.name, field.hint)}
								bind:value={values[field.name]}
							/>
						{/if}
					{/each}
				</div>
			{/if}

			<div>
				<Button onclick={runNow} disabled={running || !selectedKey}>
					{running ? m.common_saving() : m.jobs_import_run_now()}
				</Button>
			</div>
		</div>
	</Card>

	<Card>
		{#snippet header()}
			<h2 class="text-lg font-semibold">{m.jobs_import_schedule()}</h2>
		{/snippet}
		<div class="flex flex-col gap-4">
			<CronBuilder label={m.jobs_import_cron()} bind:value={cron} />
			<div class="w-full sm:max-w-xs">
				<Input
					label={m.jobs_schedule_label()}
					hint={m.jobs_schedule_label_hint()}
					placeholder={m.jobs_schedule_label_placeholder()}
					bind:value={scheduleLabel}
				/>
			</div>
			<div class="w-full sm:max-w-xs">
				<Input
					label={m.jobs_import_timezone()}
					hint={m.jobs_schedule_timezone_hint()}
					placeholder="Europe/Rome"
					bind:value={timezone}
				/>
			</div>
			<div>
				<Button
					variant="outline"
					onclick={createSchedule}
					disabled={scheduling || !cron || !selectedKey}
				>
					{scheduling ? m.common_saving() : m.jobs_import_schedule()}
				</Button>
			</div>

			{#if schedules.length > 0}
				<ul class="divide-y divide-border rounded-md border border-border">
					{#each schedules as schedule (schedule.id)}
						<li class="flex items-center justify-between gap-4 px-3 py-2 text-sm">
							<div class="flex min-w-0 flex-col gap-0.5">
								<!-- The job first: a list of recurrences with no names on them
									 says when something happens and never what. -->
								<span class="font-medium">
									{jobLabel(schedule.name)}
									<!-- The name given when it was created, where there is one: two
										 schedules of the same import are otherwise the same line twice. -->
									{#if scheduleSuffix(schedule.id)}
										<span class="text-muted-foreground">· {scheduleSuffix(schedule.id)}</span>
									{/if}
								</span>
								<span class="text-sm text-muted-foreground">
									{schedule.cronExpression
										? describeCron(schedule.cronExpression, getLocale())
										: `${schedule.everyMs}ms`}
									· {schedule.timezone}
								</span>
								<span class="text-xs text-muted-foreground tabular-nums">
									{m.jobs_schedule_next()}: {formatDateTime(schedule.nextRunAt, getLocale())}
									{#if schedule.lastRunAt}
										· {m.jobs_schedule_last()}: {formatDateTime(schedule.lastRunAt, getLocale())}
									{/if}
								</span>
							</div>
							<div class="flex items-center gap-2">
								<Badge>{schedule.status}</Badge>
								<Button variant="ghost" size="sm" onclick={() => removeSchedule(schedule.id)}>
									{#snippet leadingIcon()}
										<Trash2 class="size-4" aria-hidden="true" />
									{/snippet}
									{m.common_delete()}
								</Button>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</Card>
</div>
