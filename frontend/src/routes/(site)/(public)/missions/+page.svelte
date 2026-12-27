<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { authState } from '$lib/auth.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { missionNote, type MissionNote } from '$lib/missions';
	import { missionsState } from '$lib/missions.svelte';
	import { m } from '$lib/paraglide/messages';
	import { permissionsState } from '$lib/permissions.svelte';
	import { isLearnt, MISSIONS } from '$shared/missions';
	import { PERMISSION_SLUGS } from '$shared/permissions';

	const habits = $derived(missionsState.habits);
	const rows = $derived(
		MISSIONS.map(({ key }) => ({
			key,
			note: missionNote(key, habits),
			learnt: isLearnt(habits, key)
		}))
	);
	const learnt = $derived(rows.filter((row) => row.learnt).length);

	/** Whoever reads whether they help is who writes them. */
	const runsTheSite = $derived(permissionsState.has(PERMISSION_SLUGS.USAGE_VIEW));
</script>

{#snippet words(note: MissionNote, learnt: boolean)}
	{@const Icon = note.icon}
	<Icon
		class="size-5 shrink-0 {learnt ? 'text-muted-foreground' : 'text-primary'}"
		aria-hidden="true"
	/>
	<span class="min-w-0 flex-1">
		<span class="block font-display text-base leading-snug font-semibold">{note.title}</span>
		<span class="block text-sm text-muted-foreground">
			{note.why}
			{#if note.needsAccount && !authState.isAuthenticated}{m.missions_account()}{/if}
		</span>
	</span>
{/snippet}

<div class="flex max-w-3xl flex-col gap-5">
	<PageTitle title={m.missions_title()} subtitle={m.missions_subtitle()} />

	<section class="flex flex-col gap-2">
		<p class="text-sm text-muted-foreground tabular-nums">
			{m.missions_progress({ count: learnt, total: rows.length })}
		</p>
		<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
			{#each rows as { key, note, learnt } (key)}
				<li>
					{#if learnt}
						<div class="flex items-center gap-4 px-4 py-3">
							{@render words(note, true)}
							<span class="inline-flex shrink-0 items-center gap-1.5 text-sm text-success">
								<Check class="size-4" aria-hidden="true" />
								{m.missions_learnt()}
							</span>
						</div>
					{:else}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- missionNote resolves the page it leads to -->
						<a
							class="flex items-center gap-4 px-4 py-3 hover:bg-accent/40"
							href={note.href}
							onclick={() => missionsState.start(key)}
						>
							{@render words(note, false)}
							<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	<div class="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
		<p class="max-w-[60ch] min-w-0">
			{habits.isOff ? m.missions_off_note() : m.missions_on_note()}
		</p>
		<Button size="sm" variant="outline" onclick={() => missionsState.turn(!habits.isOff)}>
			{habits.isOff ? m.missions_turn_on() : m.missions_turn_off()}
		</Button>
	</div>

	{#if runsTheSite}
		<div class="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
			<p class="max-w-[60ch] min-w-0">
				{habits.toTry.length > 0
					? m.missions_trial_left({ count: habits.toTry.length })
					: m.missions_trial_note()}
			</p>
			{#if habits.toTry.length > 0}
				<Button size="sm" variant="outline" onclick={missionsState.stopTrying}>
					{m.missions_trial_stop()}
				</Button>
			{:else}
				<Button size="sm" onclick={missionsState.tryAll}>{m.missions_trial_start()}</Button>
			{/if}
		</div>
	{/if}
</div>
