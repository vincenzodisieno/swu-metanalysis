<script lang="ts">
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import Button from './Button.svelte';

	function next() {
		const current = getLocale();
		const index = locales.indexOf(current);
		setLocale(locales[(index + 1) % locales.length]);
	}
</script>

<Button variant="ghost" size="icon" onclick={next} aria-label="Switch language">
	<span class="text-xs font-semibold uppercase">{getLocale()}</span>
</Button>
