import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { apiGet, buildsDocument, deferred, defaultQuery, optionsFrom } from '$lib/server/api';
import { breadcrumbs } from '$lib/server/structured-data';
import type { Registry } from '$api-registry/schema';

export type WeeklyReport = Registry['weeks.weekly.show']['types']['response']['data'];
export type WeekEntry = Registry['weeks.weekly.index']['types']['response']['data'][number];

/**
 * One week's report, loaded the same way whether the address names a week or
 * not.
 *
 * Two routes reach this: `/weekly`, which is whatever the newest week is, and
 * `/weekly/2026-08-24`, which is one week for ever. They are the same page and
 * the same request; only the address differs, and only because one of them has
 * to keep meaning the same thing next Monday.
 */
export async function loadWeek(
	event: Parameters<typeof optionsFrom>[0] & { url: URL; isDataRequest: boolean },
	week?: string
) {
	const options = optionsFrom(event);

	/*
	 * The report and the archive as one promise.
	 *
	 * The report is the slowest answer the site computes - two passes over a
	 * week plus the week before it - and on a client-side navigation nothing here
	 * is worth waiting for before drawing the page. A document still gets it
	 * settled, which is what a shared link and a crawler need.
	 */
	const view = (async (): Promise<WeekView> => {
		const q = await defaultQuery(event.url, options);

		const [report, weeks] = await Promise.all([
			apiGet<WeeklyReport>('weeks/report', { ...options, query: { q, week } }),
			apiGet<WeekEntry[]>('weeks', { ...options, query: { q } })
		]);

		return { q, report, weeks: weeks ?? [] };
	})();

	/*
	 * A named week with no tournaments in it does not get a page.
	 *
	 * Every Monday since the game came out is a valid date, and answering all of
	 * them with a report of zeroes would put thousands of empty pages in the
	 * sitemap's company - the definition of thin content, and a reader following
	 * a mistyped link would be told a weekend happened that did not.
	 *
	 * The site having no weeks at all is different: that is an empty archive, and
	 * the page says so in words.
	 *
	 * Only a document can answer 404, so only a document waits: a named week is
	 * reached from a link or the archive, where the address is one we wrote.
	 */
	const settled = week || buildsDocument(event) ? await view : null;
	if (week && (!settled?.report || settled.report.totals.tournaments === 0)) {
		error(404, 'Not found');
	}

	const report = settled?.report ?? null;
	const title = report ? m.weekly_meta_title({ weekend: report.week.weekend }) : m.weekly_title();

	return {
		view: settled ?? deferred(view, { q: '', report: null, weeks: [] }),
		/*
		 * The Saturday, out here rather than inside the promise, because the
		 * heading is written before the report arrives. Null only where the load
		 * did not wait - which is never on a named week, the one page whose
		 * heading names a date.
		 */
		weekend: report?.week.weekend ?? null,
		meta: {
			title,
			description: m.seo_weekly_description(),
			...(report
				? {
						image: resolve('/og/[kind]/[id]', { kind: 'week', id: report.week.start })
					}
				: {})
		},
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.weekly_title(), path: '/weekly' },
				...(report ? [{ name: title, path: `/weekly/${report.week.start}` }] : [])
			])
		]
	};
}

/** What a weekly page draws: the report, and every week there is. */
export type WeekView = {
	q: string;
	report: WeeklyReport | null;
	weeks: WeekEntry[];
};
