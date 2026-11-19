<script lang="ts">
	import Swords from '@lucide/svelte/icons/swords';
	import { m } from '$lib/paraglide/messages';
	import { toastState } from '$lib/toast.svelte';
	import { copyText } from '$lib/deck-export';
	import Button from '$lib/components/common/Button.svelte';

	/**
	 * Try a list in the simulator.
	 *
	 * Karabast takes a deck as a pasted link from a site it knows - melee is one -
	 * or as the swudb JSON, and nothing else: there is no address that opens it
	 * with a deck already loaded. So the button copies what Karabast reads and
	 * opens it, and the toast says where to paste. The copy starts before the tab
	 * opens, while this page still has the focus the clipboard needs.
	 */
	let { payload }: { payload: string } = $props();

	const KARABAST_URL = 'https://karabast.net';

	async function play() {
		const copying = copyText(payload);
		window.open(KARABAST_URL, '_blank', 'noopener');
		if (await copying) toastState.success(m.karabast_copied());
		else toastState.error(m.deck_export_copy_failed());
	}
</script>

<Button size="sm" variant="outline" onclick={play}>
	<Swords class="size-4" aria-hidden="true" />
	{m.karabast_play()}
</Button>
