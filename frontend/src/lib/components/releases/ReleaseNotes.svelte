<script lang="ts">
	import type { ReleaseSection } from '$shared/releases';

	let { sections }: { sections: ReleaseSection[] } = $props();
</script>

<div class="flex flex-col gap-4">
	{#each sections as section (section.heading)}
		<div>
			<h3 class="text-sm font-semibold">{section.heading}</h3>
			<ul class="mt-1 flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
				{#each section.items as item (item)}
					<li>{item}</li>
				{/each}
			</ul>
		</div>
	{/each}
</div>
