import { browser } from '$app/environment';
import { api } from '$lib/services/client';
import { getLocale } from '$lib/paraglide/runtime';
import { RELEASE_FALLBACK_LOCALE, type ReleaseSection } from '$shared/releases';
import type { Registry } from '$api-registry/schema';

export type Release = Registry['releases.releases.latest']['types']['response']['data'];

/**
 * The last version this browser was shown the notes for.
 *
 * Kept per browser rather than per account on purpose: what is being remembered
 * is "this screen has already been read", which is a property of the screen in
 * front of somebody, not of their account. A column on `users` would also mean
 * a write on every first page load, for a dialog.
 */
const SEEN_KEY = 'metanalysis:seen-release';

function readSeen(): string | null {
	if (!browser) return null;
	try {
		return window.localStorage.getItem(SEEN_KEY);
	} catch {
		// Private windows and blocked site data throw on access rather than
		// answering null; the notes are shown again, which is the harmless side.
		return null;
	}
}

function writeSeen(version: string) {
	try {
		window.localStorage.setItem(SEEN_KEY, version);
	} catch {
		// Nothing to do: the dialog closes either way, it simply returns next time.
	}
}

/** The reader's own language if the release was written in it, else the primary. */
export function sectionsFor(release: Release): ReleaseSection[] {
	const notes = release.notes as Partial<Record<string, ReleaseSection[]>>;
	return notes[getLocale()] ?? notes[RELEASE_FALLBACK_LOCALE] ?? [];
}

function createReleaseState() {
	let latest = $state<Release | null>(null);
	let open = $state(false);
	/** The layout's effect re-runs on every navigation; the answer does not change. */
	let checked = false;

	async function check() {
		if (checked) return;
		checked = true;

		// A 404 is the answer on a database with no release recorded yet, and it
		// reaches here as an error like any other: nothing to show either way.
		const [result, error] = await api.request('releases.releases.latest', {}).safe();
		if (error) return;

		latest = result.data;
		// A browser that has never seen the dialog is not shown the whole history
		// on its first visit: the version is recorded and the notes wait for the
		// next release, which is the first one this reader has actually missed.
		const seen = readSeen();
		if (seen === null) writeSeen(latest.version);
		else if (seen !== latest.version) open = true;
	}

	return {
		get latest() {
			return latest;
		},
		get open() {
			return open;
		},
		check,
		dismiss() {
			if (latest) writeSeen(latest.version);
			open = false;
		}
	};
}

export const releaseState = createReleaseState();
