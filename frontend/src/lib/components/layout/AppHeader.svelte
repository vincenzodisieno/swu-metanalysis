<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import { resolve } from '$lib/paths';
	import { searchState } from '$lib/search.svelte';
	import logo from '$lib/assets/logo.svg';
	import { m } from '$lib/paraglide/messages';
</script>

<!-- Below 1024px only: the way home and the search. Everything else is at the bottom
	 of the screen, where the thumb is. z-30 keeps it above a table's pinned column. -->
<header
	class="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-border bg-background px-4 sm:px-6 lg:hidden"
>
	<a href={resolve('/')} class="flex items-center gap-2 font-display text-lg font-semibold">
		<img src={logo} alt="" class="size-6 shrink-0" aria-hidden="true" />
		{m.app_name()}
	</a>
	<button
		type="button"
		class="-mr-2 flex h-11 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground hover:text-foreground"
		onclick={() => searchState.open()}
	>
		<Search class="size-5" aria-hidden="true" />
		{m.nav_search()}
	</button>
</header>
