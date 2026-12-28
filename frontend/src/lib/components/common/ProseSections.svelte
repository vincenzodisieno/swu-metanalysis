<script lang="ts" module>
	export type ProseSection = {
		title: string;
		paragraphs: string[];
		link?: { label: string; href: string };
	};
</script>

<script lang="ts">
	/** Titled paragraphs, for the few pages that are read rather than looked up. */
	let { sections }: { sections: ProseSection[] } = $props();
</script>

{#each sections as { title, paragraphs, link } (title)}
	<section class="flex flex-col gap-2">
		<h2 class="font-display text-xl font-semibold">{title}</h2>
		{#each paragraphs as paragraph (paragraph)}
			<p class="max-w-prose leading-relaxed">{paragraph}</p>
		{/each}
		{#if link}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- the page resolves its own routes, and an address to write to is not one -->
			<a
				class="inline-flex min-h-8 w-fit items-center text-primary hover:underline"
				href={link.href}
			>
				{link.label}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	</section>
{/each}
