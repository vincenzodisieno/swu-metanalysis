<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import X from '@lucide/svelte/icons/x';
	import { onDestroy } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { authState } from '$lib/auth.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { missionNote } from '$lib/missions';
	import { missionsState } from '$lib/missions.svelte';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { releaseState } from '$lib/releases.svelte';
	import { plainRoute } from '$lib/usage';

	/** Long enough to have read what the page was opened for. */
	const SETTLED_MS = 8_000;
	/** Whoever is trying them all is waiting for the next one. */
	const ON_TRIAL_MS = 1_500;

	const proposed = $derived(missionsState.proposed);
	const running = $derived(missionsState.running);
	const key = $derived(running ?? proposed);
	const note = $derived(key && missionNote(key, missionsState.habits));

	let path = '';
	let timer: ReturnType<typeof setTimeout> | undefined;

	afterNavigate(() => {
		// A filter written in the address is a navigation too, and not another page.
		if (page.url.pathname === path) return;
		path = page.url.pathname;
		missionsState.putAway();
		clearTimeout(timer);
		if (plainRoute(page.route.id) === '/missions') return;
		const isTrial = missionsState.habits.toTry.length > 0;
		timer = setTimeout(missionsState.propose, isTrial ? ON_TRIAL_MS : SETTLED_MS);
	});
	onDestroy(() => clearTimeout(timer));
</script>

<!-- The same corner as the notice of a new version, and never together with it. -->
{#if key && note && !releaseState.open}
	{@const Icon = note.icon}
	<div
		role="status"
		class="fixed inset-x-4 bottom-[calc(var(--app-bottom-inset)+1rem)] z-30 rounded-lg border border-border bg-popover text-sm text-popover-foreground shadow-xl sm:left-auto sm:w-96"
	>
		{#if running}
			<!-- Folds to one line, for when it sits over what it is talking about. -->
			<details class="group" open>
				<summary
					class="flex min-h-11 cursor-pointer list-none items-center gap-2 pr-12 pl-4 [&::-webkit-details-marker]:hidden"
				>
					<Icon class="size-4.5 shrink-0 text-primary" aria-hidden="true" />
					<span class="min-w-0 flex-1 truncate font-display text-base font-semibold">
						{note.title}
					</span>
					<ChevronDown
						class="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
						aria-hidden="true"
					/>
				</summary>
				<div class="flex flex-col gap-3 px-4 pb-3">
					<ol class="flex list-decimal flex-col gap-1.5 pl-5 marker:text-muted-foreground">
						{#each note.steps as step (step)}
							<li>{step}</li>
						{/each}
					</ol>
					<Button size="sm" class="self-start" onclick={missionsState.finish}>
						{m.missions_finish()}
					</Button>
				</div>
			</details>
			<button
				type="button"
				class="absolute top-0.5 right-1 flex size-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
				aria-label={m.common_close()}
				onclick={missionsState.leave}
			>
				<X class="size-4" aria-hidden="true" />
			</button>
		{:else}
			<div class="flex flex-col gap-3 p-4">
				<div class="flex gap-3">
					<Icon class="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
					<div class="min-w-0">
						<p class="font-display text-base leading-snug font-semibold">{note.title}</p>
						<p class="mt-1 text-muted-foreground">
							{note.why}
							{#if note.needsAccount && !authState.isAuthenticated}{m.missions_account()}{/if}
						</p>
					</div>
				</div>
				<div class="flex items-center gap-2">
					<Button size="sm" href={note.href} onclick={() => missionsState.start(key)}>
						{m.missions_show()}
					</Button>
					<Button size="sm" variant="ghost" onclick={missionsState.skip}>
						{m.missions_skip()}
					</Button>
					<a
						class="ml-auto inline-flex min-h-9 items-center text-xs text-muted-foreground hover:text-foreground hover:underline"
						href={resolve('/missions')}
					>
						{m.missions_all()}
					</a>
				</div>
			</div>
		{/if}
	</div>
{/if}
