<script lang="ts">
	import UserRoundCheck from '@lucide/svelte/icons/user-round-check';
	import { followingState } from '$lib/following.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import AccountPopover from '$lib/components/auth/AccountPopover.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import FollowButton from './FollowButton.svelte';

	/** On a player's page: this is me, or this is somebody I follow. */
	let { playerId }: { playerId: number } = $props();

	const isMe = $derived(followingState.playerId === playerId);
</script>

{#if isMe}
	<Button variant="outline" size="sm" href={resolve('/following')}>
		<UserRoundCheck class="size-4 text-primary" aria-hidden="true" />
		{m.following_this_is_you()}
	</Button>
{:else}
	<!-- One account is one player: whoever already said who they are is not asked again. -->
	{#if followingState.playerId === null}
		<AccountPopover
			message={m.following_claim_account()}
			onpress={() => followingState.claim(playerId)}
		>
			{#snippet button({ press })}
				<Button variant="outline" size="sm" onclick={press}>
					<UserRoundCheck class="size-4" aria-hidden="true" />
					{m.following_claim()}
				</Button>
			{/snippet}
		</AccountPopover>
	{/if}
	<FollowButton
		following={followingState.followsPlayer(playerId)}
		onchange={(following) => followingState.followPlayer(playerId, following)}
	/>
{/if}
