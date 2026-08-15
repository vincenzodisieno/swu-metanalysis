<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';

	$effect(() => {
		goto(resolve('/dashboard'));
	});
</script>

<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
