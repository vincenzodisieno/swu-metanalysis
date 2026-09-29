<script lang="ts">
	import { untrack } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { META_CUTS, type MetaCut } from '$shared/meta';
	import { decodeListQuery, encodeListQuery } from '$shared/list_query';
	import { facetsState } from '$lib/facets.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.split']['types']['response']['data'];
	type Group = Report['groups'][number];

	interface Props {
		/** The encoded scope the page is reading. */
		q: string;
	}

	let { q }: Props = $props();

	/**
	 * What the field is made of, and whether each kind punches above its weight.
	 *
	 * The ranking below answers "which deck is good". This answers something no
	 * row of it can: each archetype is a few per cent of the field, so a habit
	 * shared by a third of the room - everybody on a plain base, everybody on a
	 * Force leader - is invisible until the field is grouped by it.
	 */
	let cut = $state<MetaCut>(META_CUTS[0]);

	let report = $state<Report | null>(null);
	/** The same reading over the stretch before this one, for the movement. */
	let previous = $state<Report | null>(null);
	let loadError = $state(false);

	const CUT_LABELS: Record<MetaCut, () => string> = {
		base: m.split_cut_base,
		leaderForce: m.split_cut_leader
	};

	/**
	 * Every group a cut can produce, named for a reader rather than keyed.
	 *
	 * A base is one of three things and not two: plain hit points, hit points
	 * plus the fixed epic action a whole set shares - the Force bases of Legends
	 * of the Force, the splash bases of Lords of the Ash - or a card with an
	 * ability of its own, which is then what the deck is called.
	 */
	const GROUP_LABELS: Record<string, () => string> = {
		plain: m.split_base_plain,
		force: m.split_base_force,
		splash: m.split_base_splash,
		ability: m.split_base_ability,
		unknown: m.split_base_unknown,
		other: m.split_leader_other
	};

	const groupLabel = (group: Group) =>
		cut === 'leaderForce' && group.key === 'force'
			? m.split_leader_force()
			: (GROUP_LABELS[group.key]?.() ?? group.key);

	/**
	 * The same scope one period earlier, or null where there is no earlier one.
	 *
	 * A stretch in which the legal pool did not move is the only thing a share
	 * can be compared against: "thirty days ago" would straddle whatever ban
	 * happened in between.
	 */
	const earlier = $derived.by(() => {
		const filters = decodeListQuery(q).filters;
		const format = String(filters.find((filter) => filter.field === 'format')?.value ?? '');
		const dates = filters.find((filter) => filter.field === 'date')?.value;
		if (!Array.isArray(dates) || dates.length !== 2) return null;

		const before = facetsState.previousPeriod(format, String(dates[0]), String(dates[1]));
		if (!before) return null;

		return encodeListQuery({
			filters: [
				...filters.filter((filter) => filter.field !== 'date'),
				{ field: 'date', operator: 'between', value: [before.from, before.to] }
			],
			sort: []
		});
	});

	$effect(() => {
		const scope = q;
		const chosen = cut;
		const older = earlier;

		untrack(async () => {
			report = null;
			previous = null;
			const [result, error] = await api
				.request('meta.meta.split', { query: { q: scope, cut: chosen } })
				.safe();
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;

			if (older === null) return;
			const [before] = await api
				.request('meta.meta.split', { query: { q: older, cut: chosen } })
				.safe();
			previous = before?.data ?? null;
		});
	});

	const groups = $derived(report?.groups ?? []);

	/** The share this group had of the room one period ago, where there was one. */
	const wasPlayed = (group: Group) =>
		previous?.groups.find((row) => row.key === group.key)?.share ?? null;

	/**
	 * How far a group's winners' share sits from its share of the room.
	 *
	 * Positive means it wins more often than it is brought, which is the one
	 * sentence this panel exists to let somebody say.
	 */
	const edge = (group: Group) => group.winnerShare - group.share;

	/**
	 * The track is scaled to the largest reading on it, not to a hundred.
	 *
	 * Nothing here ever fills a bar: the biggest group of bases is about half the
	 * field, so against a full-width track every row sat in the left half and the
	 * distances between them - which is what the panel is for - were drawn at
	 * half size for no reason.
	 */
	const peak = $derived(
		Math.max(...groups.flatMap((group) => [group.share, group.winnerShare]), 1)
	);

	const track = (value: number) => `${Math.min((value / peak) * 100, 100)}%`;

	/**
	 * Folded until somebody asks, with the one line worth reading left out.
	 *
	 * Open, this is a third of a phone screen between the heading and the ranking
	 * - and the ranking is what the page is for. The headline says the thing the
	 * panel exists to say: which group wins more often than it is brought, and by
	 * how much. Everything behind the disclosure is the working.
	 */
	let open = $state(false);

	const headline = $derived.by(() => {
		if (groups.length === 0) return null;
		return [...groups].sort((a, b) => Math.abs(edge(b)) - Math.abs(edge(a)))[0];
	});

	const pct = (value: number) => `${value.toFixed(1)}%`;
	/* `-0.0` is a rounding artefact and reads as a real loss; zero is zero. */
	const signed = (value: number) =>
		Math.abs(value) < 0.05 ? '0.0' : `${value > 0 ? '+' : ''}${value.toFixed(1)}`;
</script>

<Card>
	{#snippet header()}
		<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
			<div class="flex min-w-0 flex-col gap-0.5">
				<h2 class="text-sm font-medium">{m.split_title()}</h2>
				<p class="text-xs text-muted-foreground">{m.split_subtitle()}</p>
			</div>
			<!-- The cut is a question, not a filter: it does not narrow what is being
				 counted, it groups it. -->
			{#if open}
				<div class="flex shrink-0 gap-2">
					{#each META_CUTS as option (option)}
						<button
							type="button"
							class="rounded-md border px-2.5 py-1 text-xs transition-colors {cut === option
								? 'border-primary bg-primary/10'
								: 'border-border hover:bg-muted'}"
							aria-pressed={cut === option}
							onclick={() => (cut = option)}
						>
							{CUT_LABELS[option]()}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{/snippet}

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if report === null}
		<div class="flex flex-col gap-3">
			{#each { length: 3 }, row (row)}
				<Skeleton class="h-10 w-full" rounded="md" />
			{/each}
		</div>
	{:else if groups.length === 0}
		<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
	{:else}
		{#if headline}
			<p class="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
				<span class="font-medium">{groupLabel(headline)}</span>
				<span class="text-muted-foreground tabular-nums">
					{m.split_headline({
						played: pct(headline.share),
						won: pct(headline.winnerShare)
					})}
				</span>
				<span
					class="font-semibold tabular-nums {edge(headline) > 1
						? 'text-success'
						: edge(headline) < -1
							? 'text-destructive'
							: 'text-muted-foreground'}"
				>
					{signed(edge(headline))}
				</span>
			</p>
		{/if}

		<button
			type="button"
			class="inline-flex min-h-8 w-fit items-center gap-1 text-xs text-primary hover:underline"
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			{open ? m.split_less() : m.split_more({ count: groups.length })}
			<ChevronDown
				class="size-3.5 shrink-0 transition-transform {open ? 'rotate-180' : ''}"
				aria-hidden="true"
			/>
		</button>

		{#if open}
			<div class="flex flex-col gap-4">
				<!-- Said once, before the rows, because the track carries two readings and
				 neither is obvious from its shape alone. -->
				<p class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
					<span class="flex items-center gap-1.5">
						<span class="h-2.5 w-6 rounded-full bg-primary"></span>
						{m.split_legend_played()}
					</span>
					<span class="flex items-center gap-1.5">
						<span class="h-3.5 w-0.5 rounded-full bg-foreground"></span>
						{m.split_legend_won()}
					</span>
				</p>

				<ul class="flex flex-col gap-3">
					{#each groups as group (group.key)}
						{@const move = wasPlayed(group)}
						<li class="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
							<span class="flex min-w-0 items-baseline justify-between gap-2 sm:w-56 sm:shrink-0">
								<span class="min-w-0 truncate text-sm">{groupLabel(group)}</span>
								<span class="shrink-0 text-sm font-semibold tabular-nums">{pct(group.share)}</span>
							</span>

							<!-- Bar and mark on one track, so the comparison is a distance rather
							 than two numbers to subtract: the mark right of the bar's end is a
							 group that wins more often than it is brought. -->
							<!-- w-full on a phone, where the row is a column and `flex-1` would
							 stretch the track's height instead of its width. -->
							<span
								class="relative block h-2.5 w-full min-w-0 rounded-full bg-muted sm:w-auto sm:flex-1"
							>
								<span
									class="block h-full rounded-full bg-primary"
									style="width: {track(group.share)}"
								></span>
								<span
									class="absolute -top-0.5 h-3.5 w-0.5 rounded-full bg-foreground"
									style="left: {track(group.winnerShare)}"
									aria-hidden="true"
								></span>
							</span>

							<span
								class="flex shrink-0 items-baseline gap-3 text-xs text-muted-foreground tabular-nums sm:w-56 sm:justify-end"
							>
								<span>{m.split_won_share({ percent: pct(group.winnerShare) })}</span>
								<span
									class="font-medium {edge(group) > 1
										? 'text-success'
										: edge(group) < -1
											? 'text-destructive'
											: ''}"
								>
									{signed(edge(group))}
								</span>
								{#if move !== null}
									<span title={m.split_since_previous()}>{signed(group.share - move)}</span>
								{/if}
							</span>
						</li>
					{/each}
				</ul>

				<p class="text-xs text-muted-foreground">
					{m.split_hint({ entries: report.entries, winners: report.winners })}
				</p>
			</div>
		{/if}
	{/if}
</Card>
