<script lang="ts">
	import { resolve } from '$app/paths';
	import { releaseState } from '$lib/releases.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

<!-- Nothing at all until the version is known: a footer that says "v—" for a
	 moment on every page load is worse than one that arrives a beat late. -->
{#if releaseState.latest}
	<footer class="pt-8 text-center text-xs text-muted-foreground">
		<a class="hover:text-foreground" href={resolve('/releases')} title={m.releases_title()}>
			{m.app_name()}
			<span class="tabular-nums">v{releaseState.latest.version}</span>
		</a>
	</footer>
{/if}
