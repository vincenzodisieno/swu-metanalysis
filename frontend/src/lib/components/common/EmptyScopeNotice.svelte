<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import { m } from '$lib/paraglide/messages';
	import Button from './Button.svelte';
	import type { PeriodOption } from '$lib/list-query.svelte';

	/**
	 * The scope the reader asked for holds nothing, so the page shows the one
	 * before it and says so.
	 *
	 * The week after a ban is the moment most people come looking, and it is
	 * exactly the moment the archive is empty: no tournament has been played
	 * under the new list yet. An empty table there is technically correct and
	 * loses the reader, who has no way of knowing whether the site is broken or
	 * the format is new.
	 *
	 * Loud on purpose. Numbers from a period the reader did not ask for are
	 * misleading unless the swap is impossible to miss, so this is a warning
	 * rather than a footnote, and the way back to the empty view is one button.
	 */
	interface Props {
		/** The period actually on screen. */
		showing: PeriodOption;
		/** Applies the shown period for real, so the address matches the numbers. */
		onkeep: () => void;
	}

	let { showing, onkeep }: Props = $props();
</script>

<div class="flex flex-col gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3">
	<p class="flex items-start gap-2 text-sm">
		<CircleAlert class="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
		<span>
			<span class="font-medium">{m.empty_scope_title()}</span>
			{m.empty_scope_body({ period: showing.label })}
		</span>
	</p>
	<div>
		<Button variant="outline" size="sm" onclick={onkeep}>{m.empty_scope_keep()}</Button>
	</div>
</div>
