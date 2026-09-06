<script lang="ts">
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import { m } from '$lib/paraglide/messages';
	import { methodHref, type MethodTopic } from '$lib/method';

	/**
	 * One section saying what it shows and what it is computed from, in place.
	 *
	 * Sits in the heading of the box it belongs to rather than in a note at the
	 * foot of the page: by the time a reader has scrolled past a table they have
	 * already decided whether to believe it. And it answers where it is asked -
	 * a link to a page of formulas is the right thing to have and the wrong thing
	 * to make somebody navigate to mid-thought, so the short answer opens here
	 * and the long one is one click further.
	 *
	 * A disclosure rather than a hover: a note that only exists under a pointer
	 * does not exist on a phone, which is where this data is read.
	 */
	interface Props {
		topic: MethodTopic;
		/** The metric, for the button's accessible name. */
		label: string;
		/** What this section shows, in a sentence or two. */
		note: string;
	}

	let { topic, label, note }: Props = $props();

	let open = $state(false);
	let box = $state<HTMLElement>();

	/**
	 * Closing on a click anywhere else, including inside another one of these:
	 * two open notes on one page are two answers competing for the same reader.
	 */
	function onOutside(event: MouseEvent) {
		if (!open || !box) return;
		if (!box.contains(event.target as Node)) open = false;
	}
</script>

<svelte:window
	onclick={onOutside}
	onkeydown={(event) => {
		if (event.key === 'Escape') open = false;
	}}
/>

<div bind:this={box} class="relative shrink-0">
	<!-- min-h-8 for the same reason as the links in MethodLinks: this is a
		 control, and at the size of its own text it is not one on a phone. -->
	<button
		type="button"
		class="inline-flex min-h-8 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
		aria-expanded={open}
		aria-label={m.method_explain_aria({ metric: label })}
		onclick={() => (open = !open)}
	>
		<CircleHelp class="size-3.5 shrink-0" aria-hidden="true" />
		<span>{m.method_explain_short()}</span>
	</button>

	{#if open}
		<!-- Anchored to the right edge: these sit at the end of a heading row, and
			 a panel growing rightwards from there leaves the card. -->
		<div
			class="absolute right-0 z-20 mt-1 w-72 max-w-[80vw] rounded-md border border-border bg-popover p-3 text-popover-foreground shadow-lg"
		>
			<p class="text-xs leading-relaxed text-muted-foreground">{note}</p>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- methodHref() resolves the method route and appends an anchor; the rule cannot see through the call -->
			<a class="mt-2 inline-block text-xs text-primary hover:underline" href={methodHref(topic)}>
				{m.method_explain_more()}
			</a>
		</div>
	{/if}
</div>
