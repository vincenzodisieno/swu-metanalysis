<script lang="ts">
	import { INSTAGRAM_PAGE } from '$lib/instagram';
	import { m } from '$lib/paraglide/messages';
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- an address on somebody else's site; there is no route here to resolve -->
<a
	class="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground hover:underline"
	href={INSTAGRAM_PAGE}
	target="_blank"
	rel="noopener noreferrer"
>
	<!-- Their own mark, like Discord's beside it: the icon set carries no brands. -->
	<svg
		class="size-4 shrink-0"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		aria-hidden="true"
	>
		<rect x="3" y="3" width="18" height="18" rx="5" />
		<circle cx="12" cy="12" r="4" />
		<circle cx="17.25" cy="6.75" r="1.25" fill="currentColor" stroke="none" />
	</svg>
	{m.nav_instagram()}
</a>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
