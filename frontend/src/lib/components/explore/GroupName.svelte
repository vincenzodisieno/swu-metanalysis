<script lang="ts">
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import { m } from '$lib/paraglide/messages';
	import { filtersFor, groupHref, groupName, type ExploreGroup } from '$lib/explore';
	import CardName from '$lib/components/common/CardName.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { ExploreDimension } from '$shared/explore';
	import type { ListFilter as Filter } from '$shared/list_query';

	/** What a row stands for: its picture where it has one, its page, and the way into it. */
	interface Props {
		dimension: ExploreDimension;
		group: ExploreGroup;
		onnarrow: (filters: Filter[]) => void;
	}

	let { dimension, group, onnarrow }: Props = $props();

	const name = $derived(groupName(dimension, group));
	const href = $derived(groupHref(dimension, group));
	const filters = $derived(filtersFor(dimension, group));
	const isDeck = $derived(group.leader !== '' || group.base !== '');
</script>

<span class="group/name flex min-w-0 items-center gap-1">
	<svelte:element
		this={href ? 'a' : 'span'}
		href={href ?? undefined}
		class="flex min-w-0 flex-1 items-center gap-2 {href ? 'hover:underline' : ''}"
	>
		{#if isDeck}
			<DeckName leader={group.leader} base={group.base} aspect={group.aspect} size="sm" />
		{:else if dimension === 'card'}
			<CardName {name} class="line-clamp-2 leading-4.5 font-medium whitespace-normal" />
		{:else}
			{#if dimension === 'country'}
				<CountryFlag country={name} />
			{/if}
			<span class="line-clamp-2 min-w-0 leading-4.5 font-medium" title={name}>{name}</span>
		{/if}
	</svelte:element>
	{#if filters.length > 0}
		<button
			type="button"
			class="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-opacity group-hover/name:opacity-100 hover:bg-accent hover:text-foreground sm:size-7"
			aria-label={m.explore_narrow({ group: name })}
			title={m.explore_narrow({ group: name })}
			onclick={() => onnarrow(filters)}
		>
			<ListFilter class="size-3.5" aria-hidden="true" />
		</button>
	{/if}
</span>
