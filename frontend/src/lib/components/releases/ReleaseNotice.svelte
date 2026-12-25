<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { resolve } from '$lib/paths';
	import { releaseState } from '$lib/releases.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

<!-- A corner of the screen, not a dialog over it: whoever opens the site between two
	 rounds came for a number, and the notes of a new version can wait for them. -->
{#if releaseState.open && releaseState.latest}
	<div
		role="status"
		class="fixed inset-x-4 bottom-[calc(var(--app-bottom-inset)+1rem)] z-30 flex items-center gap-3 rounded-lg border border-border bg-popover py-2 pr-1 pl-4 text-sm text-popover-foreground shadow-xl sm:left-auto sm:w-auto"
	>
		<span class="min-w-0 flex-1">
			{m.releases_notice({ version: releaseState.latest.version })}
			<a
				class="inline-flex min-h-9 items-center font-medium text-primary hover:underline"
				href={resolve('/releases')}
				onclick={() => releaseState.dismiss()}
			>
				{m.releases_notice_link()}
			</a>
		</span>
		<button
			type="button"
			class="flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
			aria-label={m.common_close()}
			onclick={() => releaseState.dismiss()}
		>
			<X class="size-4" aria-hidden="true" />
		</button>
	</div>
{/if}
