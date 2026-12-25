<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';

	/** Narrows a list that is already on the page; nothing is asked of the server. */
	interface Props {
		value: string;
		placeholder: string;
		class?: string;
	}

	let { value = $bindable(), placeholder, class: className }: Props = $props();
</script>

<label class={cn('relative block w-full sm:w-64', className)}>
	<Search
		class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
		aria-hidden="true"
	/>
	<input
		type="text"
		class="h-10 w-full rounded-md border border-border bg-card pr-9 pl-9 text-base outline-none placeholder:text-muted-foreground focus:border-ring sm:h-9 sm:text-sm"
		{placeholder}
		aria-label={placeholder}
		bind:value
		autocomplete="off"
		spellcheck="false"
		data-1p-ignore
		data-lpignore="true"
	/>
	{#if value}
		<button
			type="button"
			class="absolute top-0 right-0 flex h-full w-9 items-center justify-center text-muted-foreground hover:text-foreground"
			aria-label={m.common_clear()}
			onclick={() => (value = '')}
		>
			<X class="size-4" aria-hidden="true" />
		</button>
	{/if}
</label>
