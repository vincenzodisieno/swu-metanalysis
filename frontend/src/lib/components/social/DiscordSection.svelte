<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { SocialPageState } from '$lib/social-page.svelte';
	import ConnectionSection from './ConnectionSection.svelte';

	/** The Discord channel the same posts go to, or how to connect one. */
	let { social }: { social: SocialPageState } = $props();

	const channel = $derived(social.page?.channel);
</script>

<ConnectionSection
	title={m.social_channel_title()}
	connected={channel ? { name: channel.name, note: m.social_channel_on() } : null}
	missing={m.social_channel_none()}
	steps={[
		m.social_channel_step_create(),
		m.social_channel_step_webhook(),
		m.social_channel_step_paste()
	]}
	secretLabel={m.social_channel_webhook()}
	refusal={m.social_channel_refused()}
	disconnectTitle={m.social_channel_disconnect_title()}
	disconnectText={m.social_channel_disconnect_text()}
	onconnect={social.connectChannel}
	ondisconnect={social.disconnectChannel}
/>
