<script lang="ts" module>
	/**
	 * A saved filter, spelled as the query values it sets.
	 *
	 * These are the questions people actually ask of tournament data - "only
	 * events big enough to mean something", "only players with enough matches to
	 * judge" - rather than raw column filters the reader has to assemble
	 * themselves. Toggling one merges its values into the filter set, so a
	 * template and a hand-typed search compose instead of replacing each other.
	 */
	export type FilterModifier = {
		key: string;
		label: string;
		hint?: string;
		query: Record<string, string>;
	};
</script>

<script lang="ts">
	import { cn } from '$lib/utils';

	interface Props {
		modifiers: FilterModifier[];
		values: Record<string, string>;
		onChange: (values: Record<string, string>) => void;
	}

	let { modifiers, values, onChange }: Props = $props();

	function isActive(modifier: FilterModifier): boolean {
		return Object.entries(modifier.query).every(([key, value]) => values[key] === value);
	}

	function toggle(modifier: FilterModifier) {
		const next = { ...values };
		if (isActive(modifier)) {
			for (const key of Object.keys(modifier.query)) delete next[key];
		} else {
			Object.assign(next, modifier.query);
		}
		onChange(next);
	}
</script>

{#if modifiers.length > 0}
	<div class="flex flex-wrap items-center gap-1.5">
		{#each modifiers as modifier (modifier.key)}
			{@const active = isActive(modifier)}
			<button
				type="button"
				title={modifier.hint}
				aria-pressed={active}
				onclick={() => toggle(modifier)}
				class={cn(
					'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
					'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
					active
						? 'border-primary bg-primary/10 text-primary'
						: 'border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground'
				)}
			>
				{modifier.label}
			</button>
		{/each}
	</div>
{/if}
