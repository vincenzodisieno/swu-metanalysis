<script lang="ts">
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import Button from '$lib/components/common/Button.svelte';

	/** A missing page and a broken one ask the reader to do different things. */
	const missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? m.error_missing_title() : m.error_broken_title()} · {m.app_name()}</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-16 sm:py-24">
	<p class="font-display text-5xl font-semibold text-muted-foreground tabular-nums">
		{page.status}
	</p>
	<h1 class="font-display text-2xl font-semibold text-balance">
		{missing ? m.error_missing_title() : m.error_broken_title()}
	</h1>
	<p class="text-muted-foreground">
		{missing ? m.error_missing_text() : m.error_broken_text()}
	</p>
	<div class="flex flex-wrap gap-2">
		{#if !missing}
			<Button onclick={() => location.reload()}>{m.error_retry()}</Button>
		{/if}
		<Button variant={missing ? 'primary' : 'outline'} href={resolve('/')}>
			{m.error_home()}
		</Button>
		<Button variant="outline" href={resolve('/meta')}>{m.nav_meta()}</Button>
		<Button variant="ghost" href={resolve('/feedback')}>{m.feedback_report_page()}</Button>
	</div>
</div>
