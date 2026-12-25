<script lang="ts">
	import type { Component } from 'svelte';
	import Crown from '@lucide/svelte/icons/crown';
	import Gem from '@lucide/svelte/icons/gem';
	import ShieldAlert from '@lucide/svelte/icons/shield-alert';
	import Swords from '@lucide/svelte/icons/swords';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Users from '@lucide/svelte/icons/users';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, leaderParts } from '$lib/archetype';
	import type { Finding } from '$lib/findings';
	import { formatInterval } from '$lib/bands';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { percent, signed } from '$lib/figures';

	/** The page's first answer: what the scope says, one sentence per question. */
	let { findings, loading = false }: { findings: Finding[]; loading?: boolean } = $props();

	/** "One deck in twelve" says what a share means for a day of rounds. */
	const oneIn = (share: number) => Math.max(1, Math.round(100 / share));

	const ICONS: Record<Finding['kind'], Component> = {
		popular: Users,
		dominant: Crown,
		strongest: Crown,
		counter: Swords,
		trap: ShieldAlert,
		sleeper: Gem,
		rising: TrendingUp
	};

	function titleOf(finding: Finding): string {
		switch (finding.kind) {
			case 'popular':
				return m.finding_popular_title();
			case 'dominant':
				return m.finding_dominant_title();
			case 'strongest':
				return m.finding_strongest_title();
			case 'counter':
				return m.finding_counter_title({ leader: leaderParts(finding.against.leader).character });
			case 'trap':
				return m.finding_trap_title();
			case 'sleeper':
				return m.finding_sleeper_title();
			case 'rising':
				return m.finding_rising_title();
		}
	}

	function sentenceOf(finding: Finding): string {
		switch (finding.kind) {
			case 'popular':
				return m.finding_popular({ count: oneIn(finding.share), win: percent(finding.metaWin) });
			case 'dominant':
				return m.finding_dominant({
					count: oneIn(finding.share),
					win: percent(finding.metaWin),
					interval: formatInterval(finding.interval)
				});
			case 'strongest':
				return finding.proven
					? m.finding_strongest({ interval: formatInterval(finding.interval) })
					: m.finding_strongest_unproven({ interval: formatInterval(finding.interval) });
			case 'counter':
				return m.finding_counter({ matches: finding.matches });
			case 'trap':
				return m.finding_trap({ rank: finding.rank, share: percent(finding.share) });
			case 'sleeper':
				return m.finding_sleeper({ share: percent(finding.share), matches: finding.matches });
			case 'rising':
				return finding.weeks > 1
					? m.finding_rising({ now: percent(finding.now) })
					: m.finding_rising_week({ now: percent(finding.now) });
		}
	}

	function figureOf(finding: Finding): string {
		switch (finding.kind) {
			case 'popular':
				return percent(finding.share);
			case 'counter':
				return percent(finding.expected, 0);
			case 'rising':
				return signed(finding.delta);
			default:
				return percent(finding.metaWin);
		}
	}

	const toneOf = (finding: Finding): string => {
		if (finding.kind === 'popular') return '';
		if (finding.kind === 'trap') return 'text-destructive';
		if (finding.kind === 'strongest' && !finding.proven) return '';
		return 'text-success';
	};
</script>

<!-- The cells draw their own top and left hairline and the box clips the outer ones, so
	 five sentences on a grid of three leave a blank corner and not a grey one. -->
<div class="overflow-hidden rounded-lg border border-border bg-card">
	<ul class="-mt-px -ml-px grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
		{#if loading}
			{#each { length: 6 }, cell (cell)}
				<li class="flex flex-col gap-3 border-t border-l border-border p-4">
					<Skeleton class="h-4 w-28" />
					<Skeleton class="h-9 w-full" />
					<Skeleton class="h-3 w-4/5" />
				</li>
			{/each}
		{:else}
			{#each findings as finding (finding.kind)}
				{@const Icon = ICONS[finding.kind]}
				<li class="min-w-0 border-t border-l border-border">
					<a
						href={archetypePath(finding.leader, finding.base)}
						class="flex h-full flex-col gap-2 px-4 py-3 hover:bg-accent/40"
					>
						<span class="flex items-center gap-1.5 text-sm text-muted-foreground">
							<Icon class="size-4 shrink-0" aria-hidden="true" />
							{titleOf(finding)}
						</span>
						<span class="flex items-center gap-3">
							<DeckName
								leader={finding.leader}
								base={finding.base}
								aspect={finding.aspect}
								class="flex-1"
							/>
							<span
								class="shrink-0 font-display text-2xl leading-7 font-semibold tabular-nums {toneOf(
									finding
								)}"
							>
								{figureOf(finding)}
							</span>
						</span>
						<span class="text-sm text-pretty text-muted-foreground">{sentenceOf(finding)}</span>
					</a>
				</li>
			{/each}
		{/if}
	</ul>
</div>
