<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { METHOD_TOPICS, type MethodTopic } from '$lib/method';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	/**
	 * One section per topic, in the order a reader meets the numbers.
	 *
	 * The ids come from METHOD_TOPICS rather than from strings written here, so
	 * a link elsewhere in the app that points at a section this page no longer
	 * has fails to typecheck instead of scrolling nowhere.
	 */
	type Section = { id: MethodTopic; title: string; paragraphs: string[] };

	const SECTIONS: Section[] = [
		{
			id: 'sources',
			title: m.method_sources_title(),
			paragraphs: [m.method_sources_p1(), m.method_sources_p2(), m.method_sources_p3()]
		},
		{ id: 'rules', title: m.method_rules_title(), paragraphs: [] },
		{
			id: 'win',
			title: m.method_win_title(),
			paragraphs: [m.method_win_p1(), m.method_win_p2(), m.method_win_p3(), m.method_win_p4()]
		},
		{
			id: 'sample',
			title: m.method_sample_title(),
			paragraphs: [
				m.method_sample_p1(),
				m.method_sample_p2(),
				m.method_sample_p3(),
				m.method_sample_p4()
			]
		},
		{
			id: 'share',
			title: m.method_share_title(),
			paragraphs: [m.method_share_p1(), m.method_share_p2()]
		},
		{
			id: 'relevance',
			title: m.method_relevance_title(),
			paragraphs: [
				m.method_relevance_p1(),
				m.method_relevance_recent(),
				m.method_relevance_p2(),
				m.method_relevance_p3(),
				m.method_relevance_p4(),
				m.method_relevance_prepare()
			]
		},
		{
			id: 'conversion',
			title: m.method_conversion_title(),
			paragraphs: [m.method_conversion_p1(), m.method_conversion_p2()]
		},
		{
			id: 'matchups',
			title: m.method_matchups_title(),
			paragraphs: [m.method_matchups_p1(), m.method_matchups_p2()]
		},
		{
			id: 'cards',
			title: m.method_cards_title(),
			paragraphs: [m.method_cards_p1(), m.method_cards_p2(), m.method_cards_p3()]
		},
		{
			id: 'coverage',
			title: m.method_coverage_title(),
			paragraphs: [m.method_coverage_p1(), m.method_coverage_p2()]
		},
		{
			id: 'others',
			title: m.method_others_title(),
			paragraphs: [
				m.method_others_p1(),
				m.method_others_p2(),
				m.method_others_p3(),
				m.method_others_p4()
			]
		},
		{
			id: 'limits',
			title: m.method_limits_title(),
			paragraphs: [
				m.method_limits_p1(),
				m.method_limits_p2(),
				m.method_limits_p3(),
				m.method_limits_p4()
			]
		}
	];

	/** The four conventions, which are a list rather than prose. */
	const RULES = [
		{ label: m.method_rules_draw_label(), body: m.method_rules_draw() },
		{ label: m.method_rules_byes_label(), body: m.method_rules_byes() },
		{ label: m.method_rules_scope_label(), body: m.method_rules_scope() },
		{ label: m.method_rules_units_label(), body: m.method_rules_units() }
	];

	// A section listed in the contents that this page does not draw would be a
	// dead link in the one place the site promises not to have any.
	const ordered = METHOD_TOPICS.map(
		(topic) => SECTIONS.find((section) => section.id === topic) as Section
	);
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-6">
	<PageTitle title={m.method_title()} subtitle={m.method_subtitle()} />

	<!-- The lead is the promise the rest of the page keeps, so it is not inside
		 a card with the sections: it is addressed to whoever arrived here from a
		 number they did not believe. -->
	<p class="max-w-prose text-base text-muted-foreground">{m.method_lead()}</p>

	<Card>
		<nav aria-label={m.method_toc()} class="flex flex-col gap-2">
			<h2 class="text-sm font-semibold">{m.method_toc()}</h2>
			<ul class="flex flex-wrap gap-x-4 gap-y-1.5">
				{#each ordered as section (section.id)}
					<li>
						<!-- min-h-8: twelve links in a wrapping row, each the height of its
							 own text, is a dozen 19px targets on a phone. -->
						<a
							class="inline-flex min-h-8 items-center text-sm text-primary hover:underline"
							href="#{section.id}"
						>
							{section.title}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	</Card>

	{#each ordered as section (section.id)}
		<!-- scroll-mt: the header is fixed, so an anchor landing at the top of the
			 viewport lands underneath it. -->
		<section id={section.id} class="flex scroll-mt-24 flex-col gap-3">
			<h2 class="text-lg font-semibold">{section.title}</h2>

			{#if section.id === 'rules'}
				<dl class="flex flex-col gap-3">
					{#each RULES as rule (rule.label)}
						<div class="flex flex-col gap-0.5">
							<dt class="font-medium">{rule.label}</dt>
							<dd class="max-w-prose text-sm leading-relaxed text-muted-foreground">{rule.body}</dd>
						</div>
					{/each}
				</dl>
			{/if}

			{#each section.paragraphs as paragraph, index (index)}
				<p class="max-w-prose text-sm leading-relaxed text-muted-foreground">{paragraph}</p>
			{/each}
		</section>
	{/each}
</div>
