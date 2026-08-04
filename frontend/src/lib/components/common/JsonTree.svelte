<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Self from './JsonTree.svelte';

	interface Props {
		value: unknown;
		name?: string | number;
		depth?: number;
		collapseFrom?: number;
		last?: boolean;
	}

	let { value, name, depth = 0, collapseFrom = 1, last = true }: Props = $props();

	const isArray = $derived(Array.isArray(value));
	const isObject = $derived(value !== null && typeof value === 'object');
	const entries = $derived(
		isObject ? Object.entries(value as Record<string, unknown>) : ([] as [string, unknown][])
	);
	const isEmpty = $derived(entries.length === 0);

	let open = $state(depth < collapseFrom);

	const openBracket = $derived(isArray ? '[' : '{');
	const closeBracket = $derived(isArray ? ']' : '}');

	function preview(): string {
		if (isArray) return `${openBracket} ${entries.length} ${closeBracket}`;
		return `${openBracket} ${entries.length} ${entries.length === 1 ? 'key' : 'keys'} ${closeBracket}`;
	}
</script>

{#snippet label()}
	{#if name !== undefined}
		<span class="text-muted-foreground">{name}</span><span class="text-muted-foreground">: </span>
	{/if}
{/snippet}

{#snippet scalar(v: unknown)}
	{#if typeof v === 'string'}
		<span class="text-green-600 dark:text-green-400">"{v}"</span>
	{:else if typeof v === 'number'}
		<span class="text-blue-600 dark:text-blue-400">{v}</span>
	{:else if typeof v === 'boolean'}
		<span class="text-purple-600 dark:text-purple-400">{v}</span>
	{:else}
		<span class="text-muted-foreground italic">null</span>
	{/if}
{/snippet}

<div class="font-mono text-xs leading-relaxed">
	{#if isObject}
		{#if isEmpty}
			<div>
				{@render label()}<span class="text-muted-foreground">{openBracket}{closeBracket}</span>{last
					? ''
					: ','}
			</div>
		{:else}
			<div>
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded hover:bg-muted"
					onclick={() => (open = !open)}
				>
					{#if open}
						<ChevronDown class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
					{:else}
						<ChevronRight class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
					{/if}
					{@render label()}
					{#if open}
						<span class="text-muted-foreground">{openBracket}</span>
					{:else}
						<span class="text-muted-foreground">{preview()}{last ? '' : ','}</span>
					{/if}
				</button>
				{#if open}
					<div class="ml-1.5 border-l border-border pl-3">
						{#each entries as [k, v], i (k)}
							<Self
								value={v}
								name={isArray ? i : k}
								depth={depth + 1}
								{collapseFrom}
								last={i === entries.length - 1}
							/>
						{/each}
					</div>
					<div class="text-muted-foreground">{closeBracket}{last ? '' : ','}</div>
				{/if}
			</div>
		{/if}
	{:else}
		<div>{@render label()}{@render scalar(value)}{last ? '' : ','}</div>
	{/if}
</div>
