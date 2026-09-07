<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import { m } from '$lib/paraglide/messages';
	import { methodHref } from '$lib/method';

	/**
	 * The distortion the reader has just switched on, said while it is on.
	 *
	 * A cut does not filter a table, it changes what the numbers mean: restricted
	 * to the decks that made a top 8, a win rate is high by construction, because
	 * winning is how they got in. swubase writes this permanently at the top of
	 * its matchup page, which is honest and is also how a warning stops being
	 * read. Shown only while the distortion is active, it is information rather
	 * than furniture.
	 */
	interface Props {
		/** The placement ceiling in force, or null for the whole field. */
		cut?: number | null;
		/** True where the mirror is part of what is being averaged. */
		mirrors?: boolean;
	}

	let { cut = null, mirrors = false }: Props = $props();

	const notices = $derived(
		[
			cut ? { id: 'cut', text: m.bias_cut({ cut }), topic: 'win' as const } : null,
			mirrors ? { id: 'mirror', text: m.bias_mirror(), topic: 'matchups' as const } : null
		].filter((notice) => notice !== null)
	);
</script>

{#if notices.length > 0}
	<div class="flex flex-col gap-1.5 rounded-lg border border-warning/40 bg-warning/5 p-3">
		{#each notices as notice (notice.id)}
			<p class="flex items-start gap-2 text-sm text-foreground">
				<!-- Centred inside a box the height of the line rather than nudged down
					 by a margin: the sentence carries a link with a thumb-sized tap
					 target, so its first line is 2rem tall and a margin measured for a
					 1.25rem one left the icon riding above the words. -->
				<span class="flex h-8 shrink-0 items-center">
					<CircleAlert class="size-4 text-warning" aria-hidden="true" />
				</span>
				<span>
					{notice.text}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- methodHref() resolves the method route and appends an anchor; the rule cannot see through the call -->
					<a
						class="inline-flex min-h-8 items-center text-muted-foreground hover:text-foreground hover:underline"
						href={methodHref(notice.topic)}
					>
						{m.method_explain_short()}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</span>
			</p>
		{/each}
	</div>
{/if}
