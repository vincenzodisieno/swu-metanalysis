<script lang="ts">
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import { USAGE_RETENTION_DAYS } from '$shared/usage';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import ProseSections, { type ProseSection } from '$lib/components/common/ProseSections.svelte';

	/**
	 * What is kept about people. Every sentence here is something the code does: whoever
	 * changes what is stored, or for how long, changes this page and its date with it.
	 */
	const UPDATED = '2027-01-01';
	const MAILBOX = 'starflashswu@gmail.com';

	const sections: ProseSection[] = [
		{
			title: m.privacy_who_title(),
			paragraphs: [m.privacy_who_p1()],
			link: { label: MAILBOX, href: `mailto:${MAILBOX}` }
		},
		{
			title: m.privacy_reading_title(),
			paragraphs: [
				m.privacy_reading_p1(),
				m.privacy_reading_p2({ days: USAGE_RETENTION_DAYS }),
				m.privacy_reading_p3()
			]
		},
		{ title: m.privacy_cookies_title(), paragraphs: [m.privacy_cookies_p1()] },
		{
			title: m.privacy_players_title(),
			paragraphs: [m.privacy_players_p1(), m.privacy_players_names(), m.privacy_players_p2()]
		},
		{
			title: m.privacy_account_title(),
			paragraphs: [
				m.privacy_account_p1(),
				m.privacy_account_p2(),
				m.privacy_account_loans(),
				m.privacy_account_p3(),
				m.privacy_account_p4()
			]
		},
		{ title: m.privacy_feedback_title(), paragraphs: [m.privacy_feedback_p1()] },
		{ title: m.privacy_others_title(), paragraphs: [m.privacy_others_p1(), m.privacy_others_p2()] },
		{ title: m.privacy_basis_title(), paragraphs: [m.privacy_basis_p1()] },
		{
			title: m.privacy_rights_title(),
			paragraphs: [m.privacy_rights_p1(), m.privacy_rights_copies(), m.privacy_rights_p2()]
		}
	];
</script>

<div class="mx-auto flex w-full max-w-3xl flex-col gap-7">
	<div class="flex flex-col gap-2">
		<PageTitle title={m.privacy_title()} icon={ShieldCheck} />
		<p class="max-w-prose text-lg leading-relaxed">{m.privacy_lead()}</p>
	</div>
	<ProseSections {sections} />
	<p class="text-sm text-muted-foreground">{m.privacy_updated({ date: formatDate(UPDATED) })}</p>
</div>
