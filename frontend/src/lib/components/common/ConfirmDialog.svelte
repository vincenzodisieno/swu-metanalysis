<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from './Button.svelte';

	interface Props {
		open: boolean;
		title: string;
		message?: string;
		confirmLabel?: string;
		cancelLabel?: string;
		destructive?: boolean;
		onConfirm: () => void;
		onCancel?: () => void;
	}

	let {
		open = $bindable(),
		title,
		message,
		confirmLabel = m.common_confirm(),
		cancelLabel = m.common_cancel(),
		destructive = false,
		onConfirm,
		onCancel
	}: Props = $props();

	let dialogEl = $state<HTMLDialogElement | undefined>();

	$effect(() => {
		if (!dialogEl) return;
		if (open && !dialogEl.open) dialogEl.showModal();
		if (!open && dialogEl.open) dialogEl.close();
	});

	function close() {
		open = false;
		onCancel?.();
	}

	function confirm() {
		open = false;
		onConfirm();
	}
</script>

<!-- m-auto for the reason in ReleaseDialog: Tailwind's reset zeroes the margin
	 the browser centres a modal dialog with. -->
<dialog
	bind:this={dialogEl}
	onclose={close}
	oncancel={close}
	class="m-auto w-full max-w-sm rounded-lg border border-border bg-card p-0 text-card-foreground backdrop:bg-black/50"
>
	<div class="p-5">
		<h2 class="text-base font-semibold">{title}</h2>
		{#if message}
			<p class="mt-2 text-sm text-muted-foreground">{message}</p>
		{/if}

		<div class="mt-5 flex justify-end gap-2">
			<Button variant="outline" onclick={close}>{cancelLabel}</Button>
			<Button variant={destructive ? 'destructive' : 'primary'} onclick={confirm}>
				{confirmLabel}
			</Button>
		</div>
	</div>
</dialog>
