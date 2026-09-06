<script lang="ts">
	import Sigma from '@lucide/svelte/icons/sigma';
	import { m } from '$lib/paraglide/messages';
	import { methodHref, type MethodTopic } from '$lib/method';

	/**
	 * Where the numbers on this page come from, as links.
	 *
	 * A page of statistics that does not say how it computed them is asking to be
	 * believed. Every figure here has a rule behind it and the rules are written
	 * out on one page, so what is left is to put the door to them next to the
	 * numbers rather than in a footer: a reader doubts a figure while looking at
	 * it, not later.
	 *
	 * A row of plain links rather than an icon per column heading: the headings
	 * are already sort buttons, and an anchor inside a button is a control inside
	 * a control - unreachable by keyboard in the order anybody expects.
	 */
	interface Props {
		topics: { topic: MethodTopic; label: string }[];
	}

	let { topics }: Props = $props();
</script>

<p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
	<span class="inline-flex items-center gap-1.5">
		<Sigma class="size-3.5 shrink-0" aria-hidden="true" />
		{m.method_explain_prefix()}
	</span>
	{#each topics as entry (entry.topic)}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- methodHref() resolves the method route and appends an anchor; the rule cannot see through the call -->
		<!-- min-h-8: at 12px these are 16px tall, which is a third of what a thumb
			 can reliably hit, and they are the way to the one page that says where
			 the numbers come from. -->
		<a
			class="inline-flex min-h-8 items-center hover:text-foreground hover:underline"
			href={methodHref(entry.topic)}
			title={m.method_explain_aria({ metric: entry.label })}
		>
			{entry.label}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/each}
</p>
