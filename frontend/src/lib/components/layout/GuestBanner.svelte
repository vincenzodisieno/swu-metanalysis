<script lang="ts">
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import { resolve } from '$app/paths';
	import { authState } from '$lib/auth.svelte';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
</script>

{#if authState.user?.isGuest}
	<div
		class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3"
	>
		<div class="flex min-w-0 items-center gap-2 text-sm">
			<UserPlus class="size-4 shrink-0" aria-hidden="true" />
			<span>{m.guest_banner()}</span>
		</div>
		<Button size="sm" href={resolve('/signup')}>{m.guest_register()}</Button>
	</div>
{/if}
