<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import Meter from '$lib/components/common/Meter.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { META_CUTS, type MetaCut } from '$shared/meta';
	import { evidenceOf } from '$shared/rates';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type Group = Registry['meta.meta.split']['types']['response']['data']['groups'][number];

	/**
	 * The field in three or four pieces.
	 *
	 * A habit shared by a third of the room - everybody on a plain base - is in no row of
	 * the standings, where each deck is a few per cent.
	 */
	let { q }: { q: string } = $props();

	let cut = $state<MetaCut>(META_CUTS[0]);
	let groups = $state.raw<Group[] | null>(null);

	$effect(() => {
		let current = true;
		api
			.request('meta.meta.split', { query: { q, cut } })
			.safe()
			.then(([result, error]) => {
				if (current) groups = error ? [] : result.data.groups;
			});
		return () => {
			current = false;
		};
	});

	const cuts = [
		{ id: 'base', label: m.split_cut_base() },
		{ id: 'leaderForce', label: m.split_cut_leader() }
	];

	const LABELS: Record<string, () => string> = {
		plain: m.split_base_plain,
		force: m.split_base_force,
		splash: m.split_base_splash,
		ability: m.split_base_ability,
		unknown: m.split_base_unknown,
		other: m.split_leader_other
	};
	const labelOf = (group: Group) =>
		cut === 'leaderForce' && group.key === 'force'
			? m.split_leader_force()
			: (LABELS[group.key]?.() ?? group.key);

	const peak = $derived(Math.max(0, ...(groups ?? []).map((group) => group.share)));

	/** Coloured only past what this many games would show by chance. */
	function winColour({ winPercentage, games }: Group): string {
		if (winPercentage === null) return '';
		const noise = 98 / Math.sqrt(evidenceOf(0, games).trials);
		if (Math.abs(winPercentage - 50) <= noise) return '';
		return winPercentage > 50 ? 'text-success' : 'text-destructive';
	}
</script>

{#if groups === null}
	<Skeleton class="h-44 w-full rounded-lg" />
{:else if groups.length > 0}
	<section class="flex flex-col gap-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="font-display text-lg font-semibold">{m.split_title()}</h2>
			<Segmented
				label={m.split_title()}
				segments={cuts}
				value={cut}
				onchange={(id) => (cut = META_CUTS.find((option) => option === id) ?? cut)}
			/>
		</div>
		<div class="overflow-hidden rounded-lg border border-border bg-card">
			<div
				class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
			>
				<span class="min-w-0 flex-1">{m.split_column_group()}</span>
				<span class="w-24 text-right sm:w-56">{m.meta_share()}</span>
				<span class="w-18 text-right">{m.meta_win_rate()}</span>
				<span class="w-14 text-right">{m.meta_conversion()}</span>
			</div>
			<ul class="divide-y divide-border/60">
				{#each groups as group (group.key)}
					<li class="flex min-h-11 items-center gap-3 px-3 py-1.5 tabular-nums">
						<span class="min-w-0 flex-1 leading-5">{labelOf(group)}</span>
						<span class="flex w-24 items-center justify-end gap-3 sm:w-56">
							<Meter value={group.share} {peak} class="hidden flex-1 sm:block" />
							<span class="w-14 text-right font-semibold">{percent(group.share)}</span>
						</span>
						<span
							class="w-18 text-right {winColour(group)}"
							title={m.meta_match_count({ count: group.matches })}
						>
							{percent(group.winPercentage)}
						</span>
						<span class="w-14 text-right">
							{group.conversionLift === null
								? '—'
								: m.meta_conversion_lift({ lift: decimal(group.conversionLift, 2) })}
						</span>
					</li>
				{/each}
			</ul>
		</div>
	</section>
{/if}
