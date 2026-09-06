<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import type { WeekEntry } from '$lib/server/weekly';

	/**
	 * Every week on record, newest first.
	 *
	 * The archive is the half of a weekly report that compounds: one page a week
	 * that never goes stale, each with its own address, each about a weekend
	 * somebody may still be searching for months later. swumetastats keeps eighty
	 * of them and they are most of what a search engine has to index there.
	 */
	interface Props {
		weeks: WeekEntry[];
		/** The week being read, so the archive says where you are. */
		current?: string | null;
	}

	let { weeks, current = null }: Props = $props();
</script>

{#if weeks.length > 0}
	<Card>
		<div class="flex flex-col gap-3">
			<h2 class="text-base font-semibold">{m.weekly_archive()}</h2>
			<ul class="scrollbar-visible flex max-h-80 flex-col divide-y divide-border overflow-y-auto">
				{#each weeks as week (week.week)}
					<li>
						<a
							class="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1 py-2 text-sm hover:bg-accent/50 {week.week ===
							current
								? 'font-medium text-primary'
								: ''}"
							href={resolve('/(site)/(public)/weekly/[week]', { week: week.week })}
							aria-current={week.week === current ? 'page' : undefined}
						>
							<span class="min-w-0 flex-1 truncate">
								{m.weekly_week_of({ weekend: formatDate(week.weekend) })}
							</span>
							<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
								{m.weekly_archive_counts({ events: week.tournaments, entries: week.entries })}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</Card>
{/if}
