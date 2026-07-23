<script lang="ts" module>
	export interface Tab {
		id: string;
		label: string;
	}
</script>

<script lang="ts">
	import { cn } from '$lib/utils';

	interface Props {
		tabs: Tab[];
		active: string;
		onChange: (id: string) => void;
	}

	let { tabs, active, onChange }: Props = $props();

	let barEl = $state<HTMLDivElement>();

	$effect(() => {
		const el = barEl?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
		el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
	});
</script>

<div
	bind:this={barEl}
	role="tablist"
	class="flex [scrollbar-width:none] gap-1 overflow-x-auto border-b border-border [&::-webkit-scrollbar]:hidden"
>
	{#each tabs as tab (tab.id)}
		<button
			type="button"
			role="tab"
			aria-selected={active === tab.id}
			data-tab={tab.id}
			class={cn(
				'shrink-0 border-b-2 px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors',
				'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
				active === tab.id
					? 'border-primary text-foreground'
					: 'border-transparent text-muted-foreground hover:text-foreground'
			)}
			onclick={() => onChange(tab.id)}
		>
			{tab.label}
		</button>
	{/each}
</div>
