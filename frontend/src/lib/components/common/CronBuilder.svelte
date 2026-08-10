<script lang="ts">
	import { getLocale } from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages';
	import Input from '$lib/components/common/Input.svelte';
	import {
		buildCron,
		describeSpec,
		parseCron,
		weekdayLabel,
		WEEKDAY_ORDER,
		type CronMode,
		type CronSpec
	} from '$lib/cron';

	/**
	 * A schedule picker that happens to emit cron, rather than a cron field.
	 *
	 * The stored value is still an expression - that is what the queue takes -
	 * but nobody has to write one: the four shapes anyone schedules are
	 * controls, and the expression is shown underneath so it stays checkable.
	 * Anything the builder cannot draw drops into the expression field itself
	 * instead of being rewritten.
	 */
	interface Props {
		/** The cron expression, bindable. */
		value: string;
		label?: string;
	}

	let { value = $bindable(), label }: Props = $props();

	let spec = $state<CronSpec>(parseCron(value));

	// One-way: the spec is the editable copy and the expression is its output.
	// Parsing `value` back on every change would fight the user mid-edit, since
	// a half-typed custom expression parses to something else.
	$effect(() => {
		value = buildCron(spec);
	});

	const MODES: { key: CronMode; label: () => string }[] = [
		{ key: 'daily', label: m.cron_mode_daily },
		{ key: 'weekly', label: m.cron_mode_weekly },
		{ key: 'monthly', label: m.cron_mode_monthly },
		{ key: 'interval', label: m.cron_mode_interval },
		{ key: 'custom', label: m.cron_mode_custom }
	];

	const description = $derived(describeSpec(spec, getLocale()));

	/** `HH:MM` for the native time input, which does not take a locale format. */
	const timeValue = $derived(
		`${String(spec.hour).padStart(2, '0')}:${String(spec.minute).padStart(2, '0')}`
	);

	function setTime(next: string) {
		const [hour, minute] = next.split(':').map(Number);
		if (Number.isFinite(hour)) spec.hour = hour;
		if (Number.isFinite(minute)) spec.minute = minute;
	}

	function toggleWeekday(day: number) {
		spec.weekdays = spec.weekdays.includes(day)
			? spec.weekdays.filter((selected) => selected !== day)
			: [...spec.weekdays, day];
	}

	const TAB_BASE =
		'shrink-0 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors cursor-pointer';
</script>

<div class="flex flex-col gap-3">
	{#if label}
		<span class="text-sm font-medium">{label}</span>
	{/if}

	<!-- Scrolls rather than wraps: five labels do not fit a 390px row, and a
		 wrapped strip changes height as the labels change language. -->
	<div class="-mx-1 overflow-x-auto px-1">
		<div class="flex w-max gap-1 rounded-lg bg-muted p-1">
			{#each MODES as mode (mode.key)}
				<button
					type="button"
					class="{TAB_BASE} {spec.mode === mode.key
						? 'bg-card font-medium text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'}"
					aria-pressed={spec.mode === mode.key}
					onclick={() => (spec.mode = mode.key)}
				>
					{mode.label()}
				</button>
			{/each}
		</div>
	</div>

	{#if spec.mode === 'custom'}
		<Input
			label={m.cron_expression()}
			hint={m.cron_expression_hint()}
			bind:value={spec.expression}
		/>
	{:else}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#if spec.mode === 'interval'}
				<Input
					label={m.cron_every_hours()}
					type="number"
					min="1"
					max="23"
					value={spec.everyHours}
					oninput={(event) => (spec.everyHours = Number(event.currentTarget.value))}
				/>
				<Input
					label={m.cron_at_minute()}
					type="number"
					min="0"
					max="59"
					value={spec.minute}
					oninput={(event) => (spec.minute = Number(event.currentTarget.value))}
				/>
			{:else}
				<Input
					label={m.cron_time()}
					type="time"
					value={timeValue}
					oninput={(event) => setTime(event.currentTarget.value)}
				/>
				{#if spec.mode === 'monthly'}
					<Input
						label={m.cron_day_of_month()}
						type="number"
						min="1"
						max="31"
						hint={m.cron_day_of_month_hint()}
						value={spec.dayOfMonth}
						oninput={(event) => (spec.dayOfMonth = Number(event.currentTarget.value))}
					/>
				{/if}
			{/if}
		</div>

		{#if spec.mode === 'weekly'}
			<div class="flex flex-col gap-1.5">
				<span class="text-sm font-medium">{m.cron_days()}</span>
				<div class="flex flex-wrap gap-1.5">
					{#each WEEKDAY_ORDER as day (day)}
						<button
							type="button"
							class="w-12 shrink-0 cursor-pointer rounded-md border px-2 py-1.5 text-xs capitalize transition-colors {spec.weekdays.includes(
								day
							)
								? 'border-primary bg-primary text-primary-foreground'
								: 'border-border text-muted-foreground hover:text-foreground'}"
							aria-pressed={spec.weekdays.includes(day)}
							onclick={() => toggleWeekday(day)}
						>
							{weekdayLabel(day, getLocale())}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	{/if}

	<!-- The sentence first, the expression second: the sentence is what the
		 reader checks, and the expression is what they would have had to write. -->
	<p class="text-sm text-muted-foreground">{description}</p>
	<code class="w-fit rounded bg-muted px-2 py-1 text-xs">{value}</code>
</div>
