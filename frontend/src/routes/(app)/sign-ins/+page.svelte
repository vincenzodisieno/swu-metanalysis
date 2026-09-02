<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Summary = Registry['sign_ins.sign_ins.index']['types']['response']['data'];

	let summary = $state<Summary | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	const KINDS = ['password', 'guest', 'verify', 'reset'] as const;

	const KIND_LABELS = {
		password: m.sign_ins_kind_password,
		guest: m.sign_ins_kind_guest,
		verify: m.sign_ins_kind_verify,
		reset: m.sign_ins_kind_reset
	} as const;

	$effect(() => {
		api
			.request('sign_ins.sign_ins.index', {})
			.safe()
			.then(([result, error]) => {
				loading = false;
				loadError = error !== null;
				summary = error ? null : result.data;
			});
	});

	/** The tallest day, so the bars are read against something rather than nothing. */
	const peak = $derived(
		Math.max(
			1,
			...(summary?.days ?? []).map((day) => KINDS.reduce((total, kind) => total + day[kind], 0))
		)
	);
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.sign_ins_title()} subtitle={m.sign_ins_subtitle()} />

	{#if loading}
		<Card><Skeleton class="h-32 w-full" /></Card>
	{:else if loadError || !summary}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else}
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			{#each KINDS as kind (kind)}
				<Stat label={KIND_LABELS[kind]()} value={String(summary.totals[kind])} />
			{/each}
		</div>

		<Card>
			<p class="text-sm text-muted-foreground">
				{m.sign_ins_people({ people: summary.people })}
			</p>

			{#if summary.days.length === 0}
				<p class="mt-3 text-sm text-muted-foreground">{m.sign_ins_empty()}</p>
			{:else}
				<!-- Wide content scrolls inside its own box; the page never does. -->
				<div class="-mx-1 mt-4 overflow-x-auto px-1">
					<div class="flex min-w-max items-end gap-2">
						{#each summary.days as day (day.day)}
							{@const total = KINDS.reduce((sum, kind) => sum + day[kind], 0)}
							<div class="flex w-10 shrink-0 flex-col items-center gap-1">
								<span class="text-[0.65rem] text-muted-foreground tabular-nums">{total}</span>
								<!-- Guests below members, in the two colours the palette already
									 uses for "state" - never an aspect hue, which means archetype. -->
								<div class="flex w-full flex-col justify-end" style="height: 96px">
									<div
										class="w-full rounded-t bg-primary"
										style="height: {Math.round(((total - day.guest) / peak) * 92)}px"
									></div>
									<div
										class="w-full bg-warning"
										style="height: {Math.round((day.guest / peak) * 92)}px"
									></div>
								</div>
								<span class="text-[0.6rem] text-muted-foreground">
									{formatDate(day.day).slice(0, 5)}
								</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			<p class="mt-4 text-xs text-muted-foreground">{m.sign_ins_privacy()}</p>
		</Card>
	{/if}
</div>
