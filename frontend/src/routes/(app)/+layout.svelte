<script lang="ts">
	import { authState } from '$lib/auth.svelte';
	import { startJobStream } from '$lib/jobs.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	$effect(() => {
		authState.setSession({ ...data.user, permissions: data.permissions });
	});

	$effect(() => {
		startJobStream(data.user.id);
	});
</script>

{@render children()}
