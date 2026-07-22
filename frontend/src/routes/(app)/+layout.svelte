<script lang="ts">
	import { authState } from '$lib/auth.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Auth itself is already guaranteed by +layout.server.ts (redirects
	// before this ever renders) - this just seeds the client-side store so
	// permissionsState/authState.user are available immediately, without
	// waiting on authState's own client-side profile() call to resolve.
	$effect(() => {
		authState.setSession({ ...data.user, permissions: data.permissions });
	});
</script>

{@render children()}
