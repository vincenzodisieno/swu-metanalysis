<script lang="ts">
	import { authState } from '$lib/auth.svelte';
	import { startJobStream } from '$lib/jobs.svelte';
	import AppFooter from '$lib/components/layout/AppFooter.svelte';
	import GuestBanner from '$lib/components/layout/GuestBanner.svelte';
	import SiteSearch from '$lib/components/layout/SiteSearch.svelte';
	import CardPreviewLayer from '$lib/components/common/CardPreviewLayer.svelte';
	import MissionCard from '$lib/components/missions/MissionCard.svelte';
	import ReleaseNotice from '$lib/components/releases/ReleaseNotice.svelte';
	import { releaseState } from '$lib/releases.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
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

	// Only for whoever may start a job: to every other reader it is a connection held
	// open, and a question refused, for nothing.
	$effect(() => {
		if (data.user && data.permissions.includes(PERMISSION_SLUGS.JOBS_VIEW)) {
			startJobStream(data.user.id);
		}
	});

	// Asked once per session rather than per navigation: the answer only changes
	// when the app is redeployed, which ends the session it would change during.
	$effect(() => {
		releaseState.check();
	});
</script>

<div>
	<!-- Standing, not a toast: being unable to change anything is a property of
		 the whole visit, and a message that fades leaves the reader guessing why
		 the next button did nothing. -->
	<GuestBanner />

	{@render children()}

	<!-- The version, where a version is looked for. It doubles as the way back
		 to the notes for anyone who dismissed the dialog on entry. -->
	<AppFooter />
</div>

<!-- One overlay for the whole app: every card thumbnail drives this same layer. -->
<CardPreviewLayer />

<SiteSearch />

<!-- What changed since this browser last looked; see releases.svelte.ts. -->
<ReleaseNotice />

<!-- Now and then, one thing the reader has not used yet; see missions.svelte.ts. -->
<MissionCard />
