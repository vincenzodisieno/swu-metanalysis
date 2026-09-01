<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '$lib/components/common/Button.svelte';
	import ReleaseNotes from './ReleaseNotes.svelte';
	import { releaseState, sectionsFor } from '$lib/releases.svelte';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';

	let dialogEl = $state<HTMLDialogElement | undefined>();

	$effect(() => {
		if (!dialogEl) return;
		if (releaseState.open && !dialogEl.open) dialogEl.showModal();
		if (!releaseState.open && dialogEl.open) dialogEl.close();
	});
</script>

{#if releaseState.latest}
	<!-- m-auto is what centres a modal dialog, and Tailwind's reset is what takes it
		 away: the browser centres `<dialog>` with `margin: auto`, and preflight sets
		 `margin: 0` on everything, which leaves the panel in the top-left corner
		 over the header. -->
	<dialog
		bind:this={dialogEl}
		onclose={() => releaseState.dismiss()}
		oncancel={() => releaseState.dismiss()}
		class="m-auto w-[calc(100vw-2rem)] max-w-md rounded-lg border border-border bg-card p-0 text-card-foreground backdrop:bg-black/50"
	>
		<div class="flex flex-col gap-4 p-5">
			<div>
				<p class="text-xs tracking-wide text-muted-foreground uppercase">
					{m.releases_eyebrow()}
				</p>
				<h2 class="text-base font-semibold">
					{m.releases_version({ version: releaseState.latest.version })}
				</h2>
				<p class="text-xs text-muted-foreground">
					{formatDate(releaseState.latest.releasedOn)}
				</p>
			</div>

			<!-- The notes can outgrow a phone; the dialog scrolls, the page does not. -->
			<div class="max-h-[50vh] overflow-y-auto">
				<ReleaseNotes sections={sectionsFor(releaseState.latest)} />
			</div>

			<div class="flex items-center justify-between gap-3">
				<a class="text-sm text-primary hover:underline" href={resolve('/releases')}>
					{m.releases_see_all()}
				</a>
				<Button onclick={() => releaseState.dismiss()}>{m.releases_dismiss()}</Button>
			</div>
		</div>
	</dialog>
{/if}
