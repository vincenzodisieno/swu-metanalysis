<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { guestState } from '$lib/guest.svelte';
	import Button from '$lib/components/common/Button.svelte';

	/**
	 * What stands in for a control that writes something down, when there is
	 * nobody to write it down for.
	 *
	 * Raised where the control would have been rather than in front of the page:
	 * the reader is asked for an account at the moment an account starts to mean
	 * something, and they can see what they are being asked for. The two ways
	 * forward are the real one and the quick one, in that order.
	 *
	 * `message` says what specifically needs the account, because "sign in to
	 * continue" over a disabled button explains nothing about what continuing
	 * would have done.
	 */
	let { message }: { message: string } = $props();
</script>

<div
	class="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border px-3 py-2.5"
>
	<p class="min-w-0 text-xs text-muted-foreground">{message}</p>
	<div class="flex shrink-0 gap-2">
		<Button size="sm" href={resolve('/signup')}>{m.guest_register()}</Button>
		<Button
			size="sm"
			variant="outline"
			disabled={guestState.entering}
			onclick={() => guestState.enter()}
		>
			{m.auth_guest_enter()}
		</Button>
	</div>
</div>
