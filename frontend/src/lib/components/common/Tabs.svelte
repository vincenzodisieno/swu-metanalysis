<script lang="ts" module>
	export interface Tab {
		id: string;
		label: string;
		/** Shown on hover, for a label too short to say what it is on its own. */
		title?: string;
	}
</script>

<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { cn } from '$lib/utils';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		tabs: Tab[];
		active: string;
		onChange: (id: string) => void;
	}

	let { tabs, active, onChange }: Props = $props();

	let barEl = $state<HTMLDivElement>();
	let canLeft = $state(false);
	let canRight = $state(false);

	/*
	 * A tournament has more rounds than fit on one line, and the strip was
	 * scrollable only by touch: the bar hid its scrollbar and a mouse wheel
	 * scrolls the page, not the strip. So it carries its own arrows, shown
	 * only while there is something to reach.
	 */
	function measure() {
		const el = barEl;
		if (!el) return;
		canLeft = el.scrollLeft > 1;
		canRight = Math.ceil(el.scrollLeft + el.clientWidth) < el.scrollWidth - 1;
	}

	function nudge(direction: -1 | 1) {
		barEl?.scrollBy({ left: direction * Math.max(120, (barEl.clientWidth ?? 0) * 0.8) });
	}

	$effect(() => {
		const el = barEl?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
		el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
	});

	// Re-measure when the tab set changes and whenever the bar is resized.
	$effect(() => {
		void tabs.length;
		const el = barEl;
		if (!el) return;
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});
</script>

<div class="relative border-b border-border">
	<div
		bind:this={barEl}
		role="tablist"
		onscroll={measure}
		class={cn(
			'flex [scrollbar-width:none] gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden',
			canLeft && 'pl-8',
			canRight && 'pr-8'
		)}
	>
		{#each tabs as tab (tab.id)}
			<button
				type="button"
				role="tab"
				aria-selected={active === tab.id}
				data-tab={tab.id}
				title={tab.title}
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

	{#if canLeft}
		<button
			type="button"
			aria-label={m.common_scroll_left()}
			class="absolute inset-y-0 left-0 flex items-center bg-gradient-to-r from-background via-background/90 to-transparent pr-4 pl-1 text-muted-foreground hover:text-foreground"
			onclick={() => nudge(-1)}
		>
			<ChevronLeft class="size-4" aria-hidden="true" />
		</button>
	{/if}
	{#if canRight}
		<button
			type="button"
			aria-label={m.common_scroll_right()}
			class="absolute inset-y-0 right-0 flex items-center bg-gradient-to-l from-background via-background/90 to-transparent pr-1 pl-4 text-muted-foreground hover:text-foreground"
			onclick={() => nudge(1)}
		>
			<ChevronRight class="size-4" aria-hidden="true" />
		</button>
	{/if}
</div>
