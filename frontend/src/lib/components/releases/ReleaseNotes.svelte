<script lang="ts">
	import type { ReleaseSection } from '$shared/releases';

	let { sections }: { sections: ReleaseSection[] } = $props();

	/** A version can open the same heading twice; to a reader it is one list. */
	const merged = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- built and thrown away inside the derived; nothing reads it back
		const byHeading = new Map<string, string[]>();
		for (const section of sections) {
			byHeading.set(section.heading, [...(byHeading.get(section.heading) ?? []), ...section.items]);
		}
		return [...byHeading].map(([heading, items]) => ({ heading, items }));
	});

	/** The changelog marks what matters with `**`, and quotes the interface with `*`. */
	const pieces = (item: string) =>
		item.split('**').map((text, index) => ({
			text: text.replace(/\*([^*]+)\*/g, '«$1»'),
			strong: index % 2 === 1
		}));
</script>

<div class="flex flex-col gap-4">
	{#each merged as section (section.heading)}
		<div>
			<h3 class="text-sm font-semibold">{section.heading}</h3>
			<ul class="mt-1 flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
				{#each section.items as item, index (index)}
					<li>
						{#each pieces(item) as piece, at (at)}{#if piece.strong}<strong
									class="font-semibold text-foreground">{piece.text}</strong
								>{:else}{piece.text}{/if}{/each}
					</li>
				{/each}
			</ul>
		</div>
	{/each}
</div>
