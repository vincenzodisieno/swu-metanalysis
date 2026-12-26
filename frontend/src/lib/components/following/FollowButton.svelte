<script lang="ts">
	import Star from '@lucide/svelte/icons/star';
	import { followingState } from '$lib/following.svelte';
	import { m } from '$lib/paraglide/messages';
	import AccountPopover from '$lib/components/auth/AccountPopover.svelte';
	import Button from '$lib/components/common/Button.svelte';

	interface Props {
		following: boolean;
		onchange: (following: boolean) => Promise<boolean>;
	}

	let { following, onchange }: Props = $props();

	let saving = $state(false);

	$effect(() => {
		void followingState.load();
	});

	async function change() {
		saving = true;
		await onchange(!following);
		saving = false;
	}
</script>

<AccountPopover message={m.following_account()} onpress={change}>
	{#snippet button({ press })}
		<Button
			variant="outline"
			size="sm"
			disabled={saving}
			aria-pressed={following}
			onclick={press}
			class={following ? 'border-primary/60 text-primary' : ''}
		>
			<Star class="size-4 {following ? 'fill-current' : ''}" aria-hidden="true" />
			{following ? m.following_on() : m.following_follow()}
		</Button>
	{/snippet}
</AccountPopover>
