<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import type { SocialPageState } from '$lib/social-page.svelte';
	import ConnectionSection from './ConnectionSection.svelte';

	/** The Instagram account the posts go to, or how to connect one. */
	let { social }: { social: SocialPageState } = $props();

	const account = $derived(social.page?.account);
	const connected = $derived(
		account
			? {
					name: `@${account.username}`,
					note: m.social_account_until({ date: formatDate(account.expiresAt) })
				}
			: null
	);
</script>

<ConnectionSection
	title={m.social_account_title()}
	{connected}
	missing={m.social_account_none()}
	steps={[
		m.social_step_account(),
		m.social_step_app(),
		m.social_step_token(),
		m.social_step_paste()
	]}
	secretLabel={m.social_token()}
	refusal={m.social_token_refused()}
	disconnectTitle={m.social_disconnect_title()}
	disconnectText={m.social_disconnect_text()}
	onconnect={social.connectAccount}
	ondisconnect={social.disconnectAccount}
/>
