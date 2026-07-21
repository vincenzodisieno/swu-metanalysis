<script lang="ts">
	import { toastState } from '$lib/toast.svelte';
	import { cn } from '$lib/utils';

	const variantClasses: Record<string, string> = {
		success: 'border-success/30 bg-success text-success-foreground',
		error: 'border-destructive/30 bg-destructive text-destructive-foreground',
		info: 'border-border bg-card text-card-foreground'
	};
</script>

<div
	class="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
>
	{#each toastState.toasts as toast (toast.id)}
		<div
			role="alert"
			class={cn(
				'pointer-events-auto flex w-full max-w-sm items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm shadow-lg',
				variantClasses[toast.variant]
			)}
		>
			<span>{toast.message}</span>
			<button
				type="button"
				aria-label="Dismiss"
				class="shrink-0 opacity-70 hover:opacity-100"
				onclick={() => toastState.dismiss(toast.id)}
			>
				&times;
			</button>
		</div>
	{/each}
</div>
