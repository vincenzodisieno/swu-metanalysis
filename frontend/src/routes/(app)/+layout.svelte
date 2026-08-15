<script lang="ts">
	import { authState } from '$lib/auth.svelte';
	import { startJobStream } from '$lib/jobs.svelte';
	import BottomNav from '$lib/components/layout/BottomNav.svelte';
	import CardPreviewLayer from '$lib/components/common/CardPreviewLayer.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	$effect(() => {
		authState.setSession({ ...data.user, permissions: data.permissions });
	});

	$effect(() => {
		startJobStream(data.user.id);
	});
</script>

<!-- Room under the last thing on the page for the bar that floats over it. -->
<div class="pb-20 sm:pb-0">
	{@render children()}
</div>

<BottomNav />

<!-- One overlay for the whole app: every card thumbnail drives this same layer. -->
<CardPreviewLayer />
