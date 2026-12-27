<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { m } from '$lib/paraglide/messages';
	import { contentsOf, dayName, waitingOn, type SocialDay } from '$lib/social';

	/** The days side by side, from the latest, each with what it holds and what is left to do. */
	let { days, chosen = $bindable() }: { days: SocialDay[]; chosen: string } = $props();
</script>

<ul aria-label={m.social_days()} class="scrollbar-visible flex snap-x gap-2 overflow-x-auto pb-2">
	{#each days as day (day.day)}
		{@const waiting = waitingOn(day).length}
		<li class="shrink-0 snap-start">
			<button
				type="button"
				aria-pressed={day.day === chosen}
				onclick={() => (chosen = day.day)}
				class="flex h-full min-h-11 w-40 flex-col items-start gap-0.5 rounded-lg border border-border bg-card px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:bg-accent"
			>
				<span class="text-base font-medium first-letter:uppercase">
					{dayName(day.day, 'short')}
				</span>
				<span class="text-muted-foreground">
					{contentsOf(day.posts.length, day.stories.length) || m.social_day_empty()}
				</span>
				{#if waiting > 0}
					<span class="font-medium text-primary">
						{waiting === 1 ? m.social_waiting_one() : m.social_waiting({ count: waiting })}
					</span>
				{:else if day.posts.length + day.stories.length > 0}
					<span class="flex items-center gap-1 text-muted-foreground">
						<Check class="size-3.5" aria-hidden="true" />
						{m.social_day_done()}
					</span>
				{/if}
			</button>
		</li>
	{/each}
</ul>
