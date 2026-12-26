<script lang="ts">
	import { untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { m } from '$lib/paraglide/messages';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { permissionsState } from '$lib/permissions.svelte';
	import { plainRoute, recordablePath } from '$lib/usage';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import FeedbackBoard from '$lib/components/feedback/FeedbackBoard.svelte';
	import FeedbackForm from '$lib/components/feedback/FeedbackForm.svelte';
	import FeedbackInbox from '$lib/components/feedback/FeedbackInbox.svelte';
	import DiscordLink from '$lib/components/layout/DiscordLink.svelte';
	import type { PageProps } from './$types';

	/** Where readers say what is broken and what is missing, and see what became of it. */
	let { data }: PageProps = $props();

	let items = $state.raw(untrack(() => data.items));
	/** The page the reader was on when they decided to write: usually what it is about. */
	let about = $state('');

	afterNavigate(({ from }) => {
		if (!from) return;
		const path = deLocalizeUrl(from.url).pathname;
		if (path !== '/feedback') about = recordablePath(plainRoute(from.route.id), path);
	});
</script>

<div class="flex max-w-5xl flex-col gap-6">
	<PageTitle title={m.feedback_title()} subtitle={m.feedback_subtitle()} />

	<div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-2">
		<FeedbackForm bind:about />
		<div class="flex min-w-0 flex-col gap-3">
			<FeedbackBoard bind:items />
			<div class="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
				<span>{m.feedback_discord()}</span>
				<DiscordLink />
			</div>
		</div>
	</div>

	{#if permissionsState.has(PERMISSION_SLUGS.FEEDBACK_MANAGE)}
		<FeedbackInbox onchange={(published) => (items = published)} />
	{/if}
</div>
