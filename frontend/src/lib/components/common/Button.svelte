<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes, HTMLAnchorAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
	export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

	interface Props extends Omit<HTMLButtonAttributes, 'children'> {
		variant?: ButtonVariant;
		size?: ButtonSize;
		fullWidth?: boolean;
		href?: HTMLAnchorAttributes['href'];
		children: Snippet;
		leadingIcon?: Snippet;
		trailingIcon?: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		fullWidth = false,
		disabled = false,
		href,
		type = 'button',
		class: className,
		children,
		leadingIcon,
		trailingIcon,
		...rest
	}: Props = $props();

	const variantClasses: Record<ButtonVariant, string> = {
		primary: 'bg-primary text-primary-foreground hover:opacity-90 active:opacity-80',
		secondary: 'bg-secondary text-secondary-foreground hover:opacity-90 active:opacity-80',
		outline:
			'border border-border bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground',
		ghost: 'bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground',
		destructive: 'bg-destructive text-destructive-foreground hover:opacity-90 active:opacity-80'
	};

	const sizeClasses: Record<ButtonSize, string> = {
		sm: 'h-9 px-3 text-sm gap-1.5',
		md: 'h-10 px-4 text-sm gap-2',
		lg: 'h-12 px-6 text-base gap-2.5',
		icon: 'h-10 w-10 shrink-0'
	};

	let classes = $derived(
		cn(
			'inline-flex items-center justify-center whitespace-nowrap rounded-md font-medium transition-colors',
			'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
			'disabled:pointer-events-none disabled:opacity-50',
			variantClasses[variant],
			sizeClasses[size],
			fullWidth && 'w-full',
			className
		)
	);
</script>

{#if href && !disabled}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href is caller-supplied and may be internal or external; the caller resolves internal routes before passing it in -->
	<a {href} class={classes} {...rest as HTMLAnchorAttributes}>
		{#if leadingIcon}{@render leadingIcon()}{/if}
		{@render children()}
		{#if trailingIcon}{@render trailingIcon()}{/if}
	</a>
{:else}
	<button {type} {disabled} class={classes} {...rest as HTMLButtonAttributes}>
		{#if leadingIcon}{@render leadingIcon()}{/if}
		{@render children()}
		{#if trailingIcon}{@render trailingIcon()}{/if}
	</button>
{/if}
