<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import type { WeekEntry } from '$lib/server/weekly';

	/**
	 * Every week on record, newest first. A page a week that never goes stale, each about a
	 * weekend somebody may still be searching for months later.
	 */
	interface Props {
		weeks: WeekEntry[];
		/** The week being read, so the archive says where you are. */
		current?: string | null;
	}

	let { weeks, current = null }: Props = $props();
</script>

{#if weeks.length > 0}
	<section class="flex flex-col gap-2">
		<h2 class="font-display text-lg font-semibold">{m.weekly_archive()}</h2>
		<ul
			class="scrollbar-visible max-h-80 divide-y divide-border/60 overflow-y-auto rounded-lg border border-border bg-card"
		>
			{#each weeks as week (week.week)}
				<li>
					<a
						class="flex min-h-10 flex-wrap items-center gap-x-3 px-3 py-1.5 text-sm hover:bg-accent/40 {week.week ===
						current
							? 'font-semibold text-primary'
							: ''}"
						href={resolve('/(site)/(public)/weekly/[week]', { week: week.week })}
						aria-current={week.week === current ? 'page' : undefined}
					>
						<span class="min-w-0 flex-1 truncate">
							{m.weekly_week_of({ weekend: formatDate(week.weekend) })}
						</span>
						<span class="shrink-0 text-muted-foreground tabular-nums">
							{m.weekly_archive_counts({ events: week.tournaments, entries: week.entries })}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}
