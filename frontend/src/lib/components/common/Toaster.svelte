<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Info from '@lucide/svelte/icons/info';
	import X from '@lucide/svelte/icons/x';
	import { toastState } from '$lib/toast.svelte';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';

	const variantClasses: Record<string, string> = {
		success: 'border-success/30 bg-success text-success-foreground',
		error: 'border-destructive/30 bg-destructive text-destructive-foreground',
		// Tinted rather than plain card: the job stream emits `info` for queued
		// and running, so this is what a long-running import looks like the whole
		// time it runs. The progress bar inherits currentColor, so tinting the
		// text is what gives the bar its fill. Mixed into the popover's colour, not left
		// see-through: what scrolls under it could be read through the notice.
		info: 'border-primary/30 bg-[color-mix(in_oklab,var(--primary)_12%,var(--popover))] text-primary'
	};

	// So the outcome is not carried by background color alone.
	const variantIcons: Record<string, typeof Info> = {
		success: CircleCheck,
		error: CircleX,
		info: Info
	};
</script>

<div
	class="pointer-events-none fixed inset-x-0 bottom-[var(--app-bottom-inset)] z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
>
	{#each toastState.toasts as toast (toast.id)}
		{@const Icon = variantIcons[toast.variant] ?? Info}
		<div
			role="alert"
			class={cn(
				'pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-lg border px-4 py-3.5 shadow-lg',
				variantClasses[toast.variant]
			)}
		>
			<div class="flex items-start justify-between gap-3">
				<Icon class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<span class="flex-1 text-sm leading-snug whitespace-pre-line">{toast.message}</span>
				<button
					type="button"
					aria-label={m.common_dismiss()}
					class="shrink-0 opacity-70 hover:opacity-100"
					onclick={() => toastState.dismiss(toast.id)}
				>
					<X class="size-4" aria-hidden="true" />
				</button>
			</div>

			{#if toast.progress !== null}
				<div class="flex items-center gap-2">
					<div class="h-2 flex-1 overflow-hidden rounded-full bg-current/15">
						<div
							class="progress-fill h-full rounded-full"
							style="width: {Math.max(2, Math.min(100, toast.progress))}%"
						></div>
					</div>
					<span class="text-xs tabular-nums opacity-80">{Math.round(toast.progress)}%</span>
				</div>
			{/if}
		</div>
	{/each}
</div>

<style>
	.progress-fill {
		background-color: currentColor;
		background-image: repeating-linear-gradient(
			45deg,
			rgba(255, 255, 255, 0.28) 0,
			rgba(255, 255, 255, 0.28) 0.5rem,
			transparent 0.5rem,
			transparent 1rem
		);
		background-size: 1rem 1rem;
		animation:
			progress-stripes 0.7s linear infinite,
			progress-pulse 1.6s ease-in-out infinite;
		transition: width 0.4s ease-out;
	}

	@keyframes progress-stripes {
		to {
			background-position: -1rem 0;
		}
	}

	@keyframes progress-pulse {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.18);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.progress-fill {
			animation: none;
		}
	}
</style>
