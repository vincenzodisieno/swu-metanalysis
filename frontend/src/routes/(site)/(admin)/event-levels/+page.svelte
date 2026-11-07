<script lang="ts">
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import { facetsState } from '$lib/facets.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import type { Registry } from '$api-registry/schema';

	type Level = Registry['event_levels.event_levels.index']['types']['response']['data'][number];

	/**
	 * The ladder as rows, the most important at the top, each holding the types
	 * on that level - so two tiers that are worth the same sit in one row rather
	 * than needing two numbers that happen to match. The numbers the filter reads
	 * are worked out from the order on save; nobody has to pick them.
	 */
	let tiers = $state<string[][]>([]);
	let unranked = $state<string[]>([]);
	let counts = $state<Record<string, number>>({});
	let saved = $state<Record<string, number | null>>({});
	let loaded = $state(false);
	let failed = $state(false);
	let saving = $state(false);

	function adopt(levels: Level[]) {
		const byRank: Record<number, string[]> = {};
		for (const level of levels) {
			if (level.rank !== null) (byRank[level.rank] ??= []).push(level.type);
		}
		tiers = Object.entries(byRank)
			.sort((a, b) => Number(b[0]) - Number(a[0]))
			.map(([, types]) => types);
		unranked = levels.filter((level) => level.rank === null).map((level) => level.type);
		counts = Object.fromEntries(levels.map((level) => [level.type, level.tournaments]));
		saved = Object.fromEntries(levels.map((level) => [level.type, level.rank]));
	}

	$effect(() => {
		void api
			.request('event_levels.event_levels.index', {})
			.safe()
			.then(([result, error]) => {
				failed = Boolean(error);
				if (!error) adopt(result.data);
				loaded = true;
			});
	});

	/** Ten apart, from the bottom up, so the lowest tier is 10 and order is all that matters. */
	const ranks = $derived.by(() => {
		const map: Record<string, number | null> = {};
		tiers.forEach((types, index) => {
			for (const type of types) map[type] = (tiers.length - index) * 10;
		});
		for (const type of unranked) map[type] = null;
		return map;
	});

	const changed = $derived(Object.keys(ranks).filter((type) => ranks[type] !== saved[type]));

	/*
	 * Every move works on indices into the rows as they stood before it, and drops
	 * a row only once it is done: taking a type out first and looking for its new
	 * row afterwards found nothing, because emptying a row shifts the ones below.
	 */
	const without = (type: string) => tiers.map((types) => types.filter((entry) => entry !== type));
	const settle = (next: string[][], type: string) => {
		tiers = next.filter((types) => types.length > 0);
		unranked = unranked.filter((entry) => entry !== type);
	};

	/** Onto an existing row, which is the same level as the types already there. */
	function into(type: string, tier: number) {
		const next = without(type);
		if (!next[tier]) return;
		next[tier] = [...next[tier], type];
		settle(next, type);
	}

	/** A row of its own, at `position` (0 is the top). */
	function between(type: string, position: number) {
		const next = without(type);
		settle([...next.slice(0, position), [type], ...next.slice(position)], type);
	}

	function toUnranked(type: string) {
		settle(without(type), type);
		unranked = [...unranked, type];
	}

	/** One level up or down, for a phone or a keyboard: past the end is a new row. */
	function step(type: string, direction: -1 | 1) {
		const current = tiers.findIndex((types) => types.includes(type));
		if (current === -1) {
			// Unranked: up puts it on the lowest level.
			if (direction === 1) return;
			if (tiers.length > 0) into(type, tiers.length - 1);
			else between(type, 0);
			return;
		}
		const target = current + direction;
		if (target < 0) between(type, 0);
		else if (target >= tiers.length) {
			if (tiers[current].length > 1) between(type, tiers.length);
			else toUnranked(type);
		} else into(type, target);
	}

	let dragged = $state<string | null>(null);
	let over = $state<string | null>(null);

	const drop = (target: () => void) => (event: DragEvent) => {
		event.preventDefault();
		if (dragged) target();
		dragged = null;
		over = null;
	};

	const allow = (zone: string) => (event: DragEvent) => {
		event.preventDefault();
		over = zone;
	};

	async function save() {
		saving = true;
		const [result, error] = await api
			.request('event_levels.event_levels.update', {
				body: { levels: changed.map((type) => ({ type, rank: ranks[type] })) }
			})
			.safe();
		saving = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		adopt(result.data);
		// The filter bar reads the ladder from the facets; ask again so it follows.
		void facetsState.load(true);
		toastState.success(m.event_levels_saved());
	}
</script>

{#snippet chip(type: string)}
	<li
		draggable="true"
		ondragstart={() => (dragged = type)}
		ondragend={() => {
			dragged = null;
			over = null;
		}}
		class="flex items-center gap-1 rounded-md border border-border bg-background py-1 pr-1 pl-1.5 text-sm {dragged ===
		type
			? 'opacity-40'
			: ''}"
	>
		<GripVertical class="size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" />
		<span class="min-w-0 truncate">{type}</span>
		<span class="text-xs text-muted-foreground tabular-nums">{counts[type] ?? 0}</span>
		<button
			type="button"
			class="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
			aria-label={m.event_levels_up({ type })}
			onclick={() => step(type, -1)}
		>
			<ChevronUp class="size-4" aria-hidden="true" />
		</button>
		<button
			type="button"
			class="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
			aria-label={m.event_levels_down({ type })}
			onclick={() => step(type, 1)}
		>
			<ChevronDown class="size-4" aria-hidden="true" />
		</button>
	</li>
{/snippet}

<!-- A thin target between two rows: dropping there makes a level of its own. -->
{#snippet gap(position: number)}
	<div
		role="presentation"
		class="h-2 rounded transition-colors {over === `gap-${position}` ? 'h-6 bg-primary/20' : ''}"
		ondragover={allow(`gap-${position}`)}
		ondragleave={() => over === `gap-${position}` && (over = null)}
		ondrop={drop(() => between(dragged!, position))}
	></div>
{/snippet}

<svelte:head><title>{m.event_levels_title()} · {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={m.event_levels_title()} subtitle={m.event_levels_subtitle()} />

	{#if failed}
		<Card><p class="text-sm text-muted-foreground">{m.event_levels_denied()}</p></Card>
	{:else if !loaded}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else}
		<p class="text-sm text-muted-foreground">{m.event_levels_drag_hint()}</p>

		<Card>
			<div class="flex flex-col">
				<span class="mb-1 text-xs font-medium text-muted-foreground">{m.event_levels_top()}</span>
				{@render gap(0)}
				{#each tiers as types, index (types.join('|'))}
					<div
						role="presentation"
						class="flex flex-col gap-1.5 rounded-lg border p-2 transition-colors sm:flex-row sm:items-center {over ===
						`tier-${index}`
							? 'border-primary bg-primary/5'
							: 'border-border'}"
						ondragover={allow(`tier-${index}`)}
						ondragleave={() => over === `tier-${index}` && (over = null)}
						ondrop={drop(() => into(dragged!, index))}
					>
						<span class="w-20 shrink-0 text-xs text-muted-foreground tabular-nums">
							{m.event_levels_tier({ number: tiers.length - index })}
						</span>
						<ul class="flex flex-wrap gap-1.5">
							{#each types as type (type)}
								{@render chip(type)}
							{/each}
						</ul>
					</div>
					{@render gap(index + 1)}
				{/each}
				<span class="mt-1 text-xs font-medium text-muted-foreground">
					{m.event_levels_bottom()}
				</span>
			</div>
		</Card>

		<!-- Types the archive holds that nobody has placed: they count only while
			 the filter is off. A new tier from the imports turns up here. -->
		<Card>
			<div
				role="presentation"
				class="flex min-h-12 flex-col gap-2 rounded-lg border border-dashed p-2 transition-colors {over ===
				'unranked'
					? 'border-primary bg-primary/5'
					: 'border-border'}"
				ondragover={allow('unranked')}
				ondragleave={() => over === 'unranked' && (over = null)}
				ondrop={drop(() => toUnranked(dragged!))}
			>
				<span class="text-xs font-medium text-muted-foreground"
					>{m.event_levels_unranked_zone()}</span
				>
				{#if unranked.length === 0}
					<span class="text-xs text-muted-foreground">{m.event_levels_unranked_empty()}</span>
				{:else}
					<ul class="flex flex-wrap gap-1.5">
						{#each unranked as type (type)}
							{@render chip(type)}
						{/each}
					</ul>
				{/if}
			</div>
		</Card>

		<div>
			<Button disabled={saving || changed.length === 0} onclick={save}>
				{m.event_levels_save()}
			</Button>
		</div>
	{/if}
</div>
