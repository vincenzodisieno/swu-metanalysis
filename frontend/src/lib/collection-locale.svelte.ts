import { browser } from '$app/environment';
import { isCardLocale, type CardLocale } from '$shared/cards';

/**
 * Which language the copies being counted are in, or null for "not said".
 *
 * Null until the reader picks one, rather than the language the site is read
 * in: an Italian reader counting an English binder recorded a binder of Italian
 * cards, and a wrong language is worse than none - it reads as a fact.
 *
 * Remembered in the browser, like the sidebar: it is a fact about somebody's
 * cards that holds from one card page to the next, and asking again on every
 * card would be the page arguing with them. The key is new because the old one
 * holds choices made when the site's language was picked for the reader, which
 * the migration that cleared every copy's language threw away as well.
 */
const KEY = 'collection:locale:v2';

function stored(): CardLocale | null {
	if (!browser) return null;
	try {
		const value = localStorage.getItem(KEY);
		return isCardLocale(value) ? value : null;
	} catch {
		// A browser that refuses storage still counts, in no language.
		return null;
	}
}

function createCollectionLocaleState() {
	let chosen = $state<CardLocale | null>(stored());

	return {
		get locale(): CardLocale | null {
			return chosen;
		},
		set(locale: CardLocale | null) {
			chosen = locale;
			if (!browser) return;
			try {
				if (locale) localStorage.setItem(KEY, locale);
				else localStorage.removeItem(KEY);
			} catch {
				/* see stored() */
			}
		}
	};
}

export const collectionLocaleState = createCollectionLocaleState();
