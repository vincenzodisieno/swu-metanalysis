<script lang="ts">
	import Hourglass from '@lucide/svelte/icons/hourglass';
	import { m } from '$lib/paraglide/messages';

	let { class: className = '' }: { class?: string } = $props();
</script>

<span
	class="inline-flex items-center gap-1.5 text-muted-foreground {className}"
	title={m.tournament_in_progress_hint()}
>
	<Hourglass class="size-4 shrink-0" aria-hidden="true" />
	{m.tournament_in_progress()}
</span>
