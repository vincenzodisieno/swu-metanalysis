<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { authState } from '$lib/auth.svelte';
	import { m } from '$lib/paraglide/messages';

	let { children } = $props();

	$effect(() => {
		if (!authState.initializing && !authState.isAuthenticated) {
			goto(resolve('/login'));
		}
	});
</script>

{#if authState.initializing}
	<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
{:else if authState.isAuthenticated}
	{@render children()}
{/if}
