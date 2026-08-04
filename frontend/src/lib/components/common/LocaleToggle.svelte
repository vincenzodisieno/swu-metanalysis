<script lang="ts">
	import Languages from '@lucide/svelte/icons/languages';
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages';
	import Button from './Button.svelte';

	function next() {
		const current = getLocale();
		const index = locales.indexOf(current);
		setLocale(locales[(index + 1) % locales.length]);
	}
</script>

<!-- The locale code stays next to the icon: the icon says "language", only the
	 code says *which* one, and with two locales the button is also a preview of
	 what you are switching away from. -->
<Button
	variant="ghost"
	size="icon"
	onclick={next}
	aria-label={m.common_switch_language()}
	class="w-auto gap-1 px-2"
>
	<Languages class="size-4" aria-hidden="true" />
	<span class="text-xs font-semibold uppercase">{getLocale()}</span>
</Button>
