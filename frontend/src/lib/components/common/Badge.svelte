<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	export type BadgeVariant =
		'primary' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning';

	interface Props extends HTMLAttributes<HTMLSpanElement> {
		variant?: BadgeVariant;
		children: Snippet;
	}

	let { variant = 'secondary', class: className, children, ...rest }: Props = $props();

	const variantClasses: Record<BadgeVariant, string> = {
		primary: 'bg-primary text-primary-foreground',
		secondary: 'bg-secondary text-secondary-foreground',
		outline: 'border border-border text-foreground',
		destructive: 'bg-destructive text-destructive-foreground',
		success: 'bg-success text-success-foreground',
		warning: 'bg-warning text-warning-foreground'
	};
</script>

<span
	class={cn(
		'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
		variantClasses[variant],
		className
	)}
	{...rest}
>
	{@render children()}
</span>
