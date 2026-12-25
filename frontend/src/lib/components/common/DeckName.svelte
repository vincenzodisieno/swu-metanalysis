<script lang="ts" module>
	export type DeckNameSize = 'sm' | 'md' | 'lg';
</script>

<script lang="ts">
	import CardImage from './CardImage.svelte';
	import { leaderParts } from '$lib/archetype';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { cn } from '$lib/utils';

	/**
	 * A deck, the way every page names one.
	 *
	 * The face says which leader faster than any text does, and the bar under it is
	 * the colour of the base - so the pair can be told in a column of forty before
	 * a single name is read. In words, the character comes first and alone on its
	 * line: with the subtitle beside it every name was cut at the comma.
	 */
	interface Props {
		leader: string;
		base: string;
		aspect?: string | null;
		size?: DeckNameSize;
		/** Off for a column too narrow for two lines of text beside the picture. */
		text?: boolean;
		/** Off where the base is all the second line has room for. */
		subtitle?: boolean;
		class?: string;
	}

	let {
		leader,
		base,
		aspect,
		size = 'md',
		text = true,
		subtitle = true,
		class: className
	}: Props = $props();

	const parts = $derived(leaderParts(leader));
	/** On the axes that group by base or by colour there is no leader to draw. */
	const title = $derived(leader ? parts.character : base);

	const TILE: Record<DeckNameSize, string> = {
		sm: 'size-7',
		md: 'size-9',
		lg: 'size-12'
	};
	const NAME: Record<DeckNameSize, string> = {
		sm: 'text-[0.95rem] leading-[1.15rem]',
		md: 'text-base leading-5',
		lg: 'text-lg leading-6'
	};
	const DETAIL: Record<DeckNameSize, string> = {
		sm: 'text-xs leading-4',
		md: 'text-[0.8rem] leading-4',
		lg: 'text-sm leading-5'
	};
</script>

<span class={cn('flex min-w-0 items-center gap-2.5', className)} title="{leader} · {base}">
	<span class="relative shrink-0 overflow-hidden rounded-[5px] {TILE[size]}">
		<CardImage
			name={leader || base}
			type={leader ? 'Leader' : 'Base'}
			shape="face"
			tint={aspectSurface(aspect)}
			class="size-full rounded-none"
			alt=""
		/>
		{#if aspect}
			<span class="absolute inset-x-0 bottom-0 h-[3px] {aspectDot(aspect)}"></span>
		{/if}
	</span>
	{#if text}
		<span class="flex min-w-0 flex-col">
			<span class="truncate font-display font-semibold tracking-[0.005em] {NAME[size]}"
				>{title}</span
			>
			{#if leader && base}
				<span class="flex min-w-0 items-center gap-1 text-muted-foreground {DETAIL[size]}">
					<span class="size-1.5 shrink-0 rounded-full {aspectDot(aspect)}" aria-hidden="true"
					></span>
					<span class="truncate {subtitle ? 'sm:shrink-0' : ''}">{base}</span>
					{#if subtitle && parts.subtitle}
						<!-- A phone row has room for two letters of it, which say nothing. -->
						<span class="truncate opacity-70 max-sm:hidden">· {parts.subtitle}</span>
					{/if}
				</span>
			{/if}
		</span>
	{/if}
</span>
