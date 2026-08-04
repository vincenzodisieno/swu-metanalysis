<script lang="ts">
	import Badge from './Badge.svelte';
	import { formatIcon, formatText } from '$lib/tournament-format';
	import { cn } from '$lib/utils';

	interface Props {
		format: string;
		class?: string;
	}

	let { format, class: className }: Props = $props();

	const Icon = $derived(formatIcon(format));
</script>

<Badge variant="outline" class={cn(formatText(format), className)}>
	<Icon class="size-3 shrink-0" aria-hidden="true" />
	{format}
</Badge>
