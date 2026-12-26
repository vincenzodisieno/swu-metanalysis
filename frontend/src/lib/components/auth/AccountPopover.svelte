<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { authState } from '$lib/auth.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import Button from '$lib/components/common/Button.svelte';
	import Popover from '$lib/components/common/Popover.svelte';

	/**
	 * A control that keeps something for its reader: pressed by nobody in particular, it
	 * says what the account is for instead of doing nothing or leaving the page.
	 */
	interface Props {
		/** What the account would be keeping. */
		message: string;
		/** What the control does for somebody signed in. */
		onpress: () => void;
		button: Snippet<[{ press: () => void }]>;
	}

	let { message, onpress, button }: Props = $props();

	const back = $derived(encodeURIComponent(page.url.pathname + page.url.search));
</script>

<Popover title={m.account_needed_title()} class="w-80 p-4">
	{#snippet trigger({ toggle })}
		{@render button({ press: () => (authState.isAuthenticated ? onpress() : toggle()) })}
	{/snippet}
	<div class="flex flex-col gap-3 text-sm">
		<p class="leading-relaxed text-muted-foreground">{message}</p>
		<div class="flex flex-wrap gap-2">
			<Button size="sm" href={resolve('/signup')}>{m.guest_register()}</Button>
			<Button size="sm" variant="outline" href="{resolve('/login')}?redirect={back}">
				{m.account_sign_in()}
			</Button>
		</div>
	</div>
</Popover>
