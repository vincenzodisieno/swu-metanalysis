<script lang="ts">
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { yearToTell } from '$lib/player-year';

	/** One line around New Year, gone by itself in February. */
	const year = yearToTell();
</script>

{#if year}
	<a
		href={resolve('/(site)/(public)/[year=year]', { year: String(year) })}
		class="flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 hover:bg-primary/15"
	>
		<Sparkles class="size-5 shrink-0 text-primary" aria-hidden="true" />
		<span class="min-w-0 flex-1">{m.year_home({ year })}</span>
		<span class="hidden shrink-0 font-semibold text-primary sm:inline">
			{m.year_home_open({ year })}
		</span>
	</a>
{/if}
