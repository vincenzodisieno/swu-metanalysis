<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	interface Props extends Omit<HTMLInputAttributes, 'value'> {
		label?: string;
		error?: string;
		hint?: string;
		value?: string | number;
		leadingIcon?: Snippet;
		trailingIcon?: Snippet;
	}

	let {
		label,
		error,
		hint,
		leadingIcon,
		trailingIcon,
		class: className,
		id,
		value = $bindable(),
		...rest
	}: Props = $props();

	const autoId = $props.id();
	let inputId = $derived(id ?? autoId);

	/**
	 * Autofill off unless the field asked for it.
	 *
	 * Nothing in this app is an address or a card number, so a browser guessing
	 * one from a label covers the field with a value it cannot hold - and the
	 * password managers guess from the same signals, which is why they are told
	 * separately, each by the flag it reads. A field that does want autofill -
	 * the login, the user form - passes an `autocomplete` token, and then none
	 * of this applies to it.
	 */
	const suppressAutofill = $derived(
		rest.autocomplete === undefined
			? ({
					autocomplete: 'off',
					autocorrect: 'off',
					autocapitalize: 'none',
					spellcheck: false,
					'data-1p-ignore': '',
					'data-lpignore': 'true',
					'data-form-type': 'other'
				} as const)
			: {}
	);
</script>

<div class="flex flex-col gap-1.5">
	{#if label}
		<label for={inputId} class="text-sm font-medium text-foreground">{label}</label>
	{/if}
	<div class="relative flex items-center">
		{#if leadingIcon}
			<span class="pointer-events-none absolute left-3 flex text-muted-foreground">
				{@render leadingIcon()}
			</span>
		{/if}
		<input
			id={inputId}
			bind:value
			{...suppressAutofill}
			class={cn(
				'h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground transition-colors',
				'placeholder:text-muted-foreground',
				'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
				'disabled:cursor-not-allowed disabled:opacity-50',
				error ? 'border-destructive' : 'border-input',
				leadingIcon && 'pl-9',
				trailingIcon && 'pr-9',
				className
			)}
			aria-invalid={!!error}
			{...rest}
		/>
		{#if trailingIcon}
			<span class="pointer-events-none absolute right-3 flex text-muted-foreground">
				{@render trailingIcon()}
			</span>
		{/if}
	</div>
	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{:else if hint}
		<p class="text-sm text-muted-foreground">{hint}</p>
	{/if}
</div>
