<script lang="ts">
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
	import { themeState } from '$lib/theme.svelte';
	import { m } from '$lib/paraglide/messages';
	import Button from './Button.svelte';
</script>

<Button
	variant="ghost"
	size="icon"
	onclick={() => themeState.toggle()}
	aria-label={m.common_toggle_theme()}
>
	{#if themeState.current === 'dark'}
		<Sun class="size-5" aria-hidden="true" />
	{:else}
		<Moon class="size-5" aria-hidden="true" />
	{/if}
</Button>
