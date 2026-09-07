import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom, type ApiOptions } from '$lib/server/api';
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
 * How far back to look for an announcement that already has an after.
 *
 * Each attempt is two passes over the archive, so this is deliberately short:
 * three changes with no played period after them means the archive itself is
 * empty, and one more request would not find anything either.
 */
const LOOKBACK = 3;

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

	const changes = await apiGet<Change[]>('format-changes', {
		...options,
		query: { perPage: PER_PAGE }
	});

	const announcements = groupAnnouncements(changes ?? []);
	const asked = event.url.searchParams.get('on');
	const format = event.url.searchParams.get('format');

	const picked = announcements.find(
		(entry) => entry.effectiveOn === asked && (!format || entry.format === format)
	);

	/*
	 * Asked for one, that one - even where it has nothing to compare yet, because
	 * "this change is too recent to say" is the answer to the question and not a
	 * failure to answer it. Without an ask, the newest one that has a before and
	 * an after, so the page opens on a comparison rather than on that sentence:
	 * a ban announced this week has no played period after it for days.
	 */
	const candidates = picked ? [picked] : announcements.slice(0, LOOKBACK);
	let chosen: Announcement | null = picked ?? announcements[0] ?? null;
	let impact: Impact | null = null;

	for (const entry of candidates) {
		impact = await impactOf(entry, options);
		if (impact) {
			chosen = entry;
			break;
		}
	}

	return {
		announcements,
		chosen,
		impact,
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
