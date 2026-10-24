import { browser } from '$app/environment';
import { getLocale } from '$lib/paraglide/runtime';
import { isCardLocale, type CardLocale } from '$shared/cards';

/**
 * Which language the copies being counted are in.
 *
 * Apart from the language the site is read in, because the two are not the same
 * question: somebody reading in Italian may hold a binder of English cards, and
 * tying the count to the interface made them switch the whole site to English to
 * record one copy. Until a language is chosen it follows the site's, which is
 * still the likeliest answer.
 *
 * Remembered in the browser, like the sidebar: it is a fact about somebody's
 * cards that holds from one card page to the next, and asking again on every
 * card would be the page arguing with them.
 */
const KEY = 'collection:locale';

function stored(): CardLocale | null {
	if (!browser) return null;
	try {
		const value = localStorage.getItem(KEY);
		return isCardLocale(value) ? value : null;
	} catch {
		// A browser that refuses storage still counts, in the site's language.
		return null;
	}
}

function createCollectionLocaleState() {
	let chosen = $state<CardLocale | null>(stored());

	return {
		get locale(): CardLocale {
			if (chosen) return chosen;
			const site = getLocale();
			return isCardLocale(site) ? site : 'en';
		},
		set(locale: CardLocale) {
			chosen = locale;
			if (!browser) return;
			try {
				localStorage.setItem(KEY, locale);
			} catch {
				/* see stored() */
			}
		}
	};
}

export const collectionLocaleState = createCollectionLocaleState();
