<script lang="ts">
	import Info from '@lucide/svelte/icons/info';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import ProseSections, { type ProseSection } from '$lib/components/common/ProseSections.svelte';

	/** What the site is, for whoever has just arrived and wonders who is behind it. */
	const sections: ProseSection[] = [
		{ title: m.about_what_title(), paragraphs: [m.about_what_p1(), m.about_what_p2()] },
		{ title: m.about_name_title(), paragraphs: [m.about_name_p1(), m.about_name_p2()] },
		{
			title: m.about_who_title(),
			paragraphs: [m.about_who_p1()],
			link: { label: m.about_who_feedback(), href: resolve('/feedback') }
		},
		{
			title: m.about_data_title(),
			paragraphs: [m.about_data_p1()],
			link: { label: m.about_data_method(), href: resolve('/method') }
		},
		{
			title: m.about_unofficial_title(),
			paragraphs: [m.about_unofficial_p1(), m.about_unofficial_p2()],
			link: { label: m.privacy_title(), href: resolve('/privacy') }
		}
	];
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-7">
	<PageTitle title={m.about_title()} icon={Info} />
	<ProseSections {sections} />
</div>
