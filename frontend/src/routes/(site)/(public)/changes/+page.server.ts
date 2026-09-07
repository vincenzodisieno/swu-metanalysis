import { m } from '$lib/paraglide/messages';
import { apiGet, buildsDocument, deferred, optionsFrom, type ApiOptions } from '$lib/server/api';
import { breadcrumbs } from '$lib/server/structured-data';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Change = Registry['format_changes.format_changes.index']['types']['response']['data'][number];
type Impact = Registry['format_changes.format_changes.impact']['types']['response']['data'];

/**
 * Every change on record in one page: there are a few dozen in a game's whole
 * life, and 100 is the largest the list endpoint accepts.
 */
const PER_PAGE = '100';

/**
 * The format's history, and what one change did to it.
 *
 * The chronology is cheap - it is a table of announcements - while the
 * before-and-after is two passes over the archive, so only the change being
 * read gets one. Which change that is lives in the address, so a comparison can
 * be sent to somebody.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const asked = event.url.searchParams.get('on');
	const format = event.url.searchParams.get('format');

	/*
	 * The whole page as one promise.
	 *
	 * Everything here is one answer - which announcements there are, which of
	 * them is being read, and what it did - and each part is settled by the one
	 * before it. Splitting them into separate deferred values would only make
	 * the markup await three things that arrive together.
	 */
	const view: Promise<View> = (async () => {
		const [changes, facets] = await Promise.all([
			apiGet<Change[]>('format-changes', { ...options, query: { perPage: PER_PAGE } }),
			apiGet<Facets>('tournaments/facets', options)
		]);

		const announcements = groupAnnouncements(changes ?? []);

		const picked = announcements.find(
			(entry) => entry.effectiveOn === asked && (!format || entry.format === format)
		);

		/*
		 * Asked for one, that one - even where it has nothing to compare yet,
		 * because "this change is too recent to say" is the answer to the question
		 * and not a failure to answer it.
		 *
		 * Without an ask, the newest one that has a before and an after, so the
		 * page opens on a comparison rather than on that sentence: a ban announced
		 * this week has no played period after it for days. Which ones those are is
		 * read off the periods rather than found by asking for each comparison in
		 * turn - a period that names what opened it is by construction one with a
		 * period before it, which is exactly what the comparison needs.
		 */
		const comparable = (entry: Announcement) =>
			(facets?.periods ?? []).some(
				(period) =>
					period.format === entry.format && period.from === entry.effectiveOn && !!period.openedBy
			);

		const chosen: Announcement | null =
			picked ?? announcements.find(comparable) ?? announcements[0] ?? null;
		const impact: Impact | null = chosen ? await impactOf(chosen, options) : null;

		return { announcements, chosen, impact };
	})();

	return {
		// Awaited into the document, handed over on a navigation; see deferred.
		view: buildsDocument(event)
			? await view
			: deferred(view, { announcements: [], chosen: null, impact: null }),
		meta: { title: m.changes_title(), description: m.seo_changes_description() },
		jsonLd: [breadcrumbs(event.url.origin, [{ name: m.changes_title(), path: '/changes' }])]
	};
};

async function impactOf(entry: Announcement, options: ApiOptions): Promise<Impact | null> {
	return apiGet<Impact>('format-changes/impact', {
		...options,
		query: { format: entry.format, effectiveOn: entry.effectiveOn }
	});
}

/** What the page draws: the chronology, the one being read, and what it did. */
type View = {
	announcements: Announcement[];
	chosen: Announcement | null;
	impact: Impact | null;
};

type Facets = {
	periods: { format: string; from: string; openedBy: string | null }[];
};

export type Announcement = {
	format: string;
	effectiveOn: string;
	cards: {
		/** As the announcement wrote it, which is what a reader recognises. */
		name: string;
		kind: string;
		/** The printing it resolved to, where the seeder identified one. */
		card: Change['card'];
	}[];
};

/**
 * One announcement, not one card.
 *
 * A ban list is published as a day: three cards suspended together are three
 * rows in the table and one event in the format's history, and listing them
 * apart would say it happened three times.
 */
function groupAnnouncements(changes: Change[]): Announcement[] {
	const byDay = new Map<string, Announcement>();

	for (const change of changes) {
		const day = String(change.effectiveOn).slice(0, 10);
		const key = `${change.format}|${day}`;
		const entry = byDay.get(key) ?? { format: change.format, effectiveOn: day, cards: [] };
		entry.cards.push({ name: change.cardName, kind: change.kind, card: change.card });
		byDay.set(key, entry);
	}

	return [...byDay.values()].sort((a, b) => b.effectiveOn.localeCompare(a.effectiveOn));
}
