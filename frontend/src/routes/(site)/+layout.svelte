<script lang="ts">
	import { authState } from '$lib/auth.svelte';
	import { startJobStream } from '$lib/jobs.svelte';
	import AppFooter from '$lib/components/layout/AppFooter.svelte';
	import GuestBanner from '$lib/components/layout/GuestBanner.svelte';
	import BottomNav from '$lib/components/layout/BottomNav.svelte';
	import CardPreviewLayer from '$lib/components/common/CardPreviewLayer.svelte';
	import ReleaseDialog from '$lib/components/releases/ReleaseDialog.svelte';
	import { releaseState } from '$lib/releases.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/*
	 * The app's own chrome, around every page that is part of the app - which is
	 * now most of them whether or not anyone is signed in. Only the pages that
	 * exist to get an account (log in, sign up, the emailed links) sit outside
	 * this group, because a header full of destinations is not what someone
	 * halfway through a password reset needs.
	 *
	 * Signed in or not is a fact about the visit, not a fact about the group: the
	 * guard that turns people away lives one level down, in (admin).
	 */
	$effect(() => {
		authState.hydrate(data.user, data.permissions);
	});

	// Nothing to stream to an anonymous reader: jobs belong to whoever dispatched
	// them, and the channel is named after that account.
	$effect(() => {
		if (data.user) startJobStream(data.user.id);
	});

	// Asked once per session rather than per navigation: the answer only changes
	// when the app is redeployed, which ends the session it would change during.
	$effect(() => {
		releaseState.check();
	});
</script>

<!-- Room under the last thing on the page for the bar that floats over it. -->
<div class="pb-20 sm:pb-0">
	<!-- Standing, not a toast: being unable to change anything is a property of
		 the whole visit, and a message that fades leaves the reader guessing why
		 the next button did nothing. -->
	<GuestBanner />

	{@render children()}

	<!-- The version, where a version is looked for. It doubles as the way back
		 to the notes for anyone who dismissed the dialog on entry. -->
	<AppFooter />
</div>

<BottomNav />

<!-- One overlay for the whole app: every card thumbnail drives this same layer. -->
<CardPreviewLayer />

<!-- What changed since this browser last looked; see releases.svelte.ts. -->
<ReleaseDialog />
