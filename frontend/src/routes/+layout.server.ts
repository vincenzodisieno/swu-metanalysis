import { m } from '$lib/paraglide/messages';
import { apiGet, isSignedIn } from '$lib/server/api';
import { leaderColours } from '$lib/server/art';
import { currencyRates } from '$lib/server/rates';
import { organization, website } from '$lib/server/structured-data';
import { choiceForLanguage, PRICE_COOKIE, readPriceChoice } from '$shared/price_choice';
import type { Registry } from '$api-registry/schema';
import type { LayoutServerLoad } from './$types';

type Profile = Registry['profile.auth.profile']['types']['response']['data'];

/**
 * Who is reading, asked once for the whole app and answered before anything
 * renders.
 *
 * It does not redirect. Most of this app describes the game rather than a
 * person, and those pages are open — a reader who has to sign in to see the
 * meta is a reader who leaves, and a crawler that gets a login form indexes a
 * login form. The two groups that do need an account carry their own guard:
 * see `(site)/(admin)/+layout.server.ts`.
 *
 * Anonymous is a normal answer, not a failure, so it comes back as `user: null`
 * rather than as a thrown redirect. Everything downstream is written for that:
 * the header shows *Log in* where it would show the account's own entries, and
 * the stored scope is simply not fetched.
 *
 * Forwards the incoming request's raw Cookie header, so the backend's
 * cookie_auth_middleware verifies it exactly as it would for a direct browser
 * request.
 */
export const load: LayoutServerLoad = async ({ request, cookies, fetch, url }) => {
	// True of every page, so it is stated once here rather than repeated by each
	// of them.
	const siteJsonLd = [
		organization(url.origin, m.app_name()),
		website(url.origin, m.app_name(), m.seo_default_description())
	];

	const [colours, rates] = await Promise.all([leaderColours(), currencyRates()]);
	const shared = {
		siteJsonLd,
		leaderColours: colours,
		rates,
		priceChoice:
			readPriceChoice(cookies.get(PRICE_COOKIE)) ??
			choiceForLanguage(request.headers.get('accept-language'))
	};

	// Not "no cookie at all": everybody carries the language one from the second page
	// on, and asking for it put a round trip that can only answer 401 in front of
	// every page of every anonymous reader.
	if (!isSignedIn(cookies)) {
		return { user: null, permissions: [], ...shared };
	}

	// Null when the API is down too: the public pages then say so themselves, where
	// an error thrown here takes the whole site with it.
	const profile = await apiGet<Profile>('account/profile', {
		fetch,
		cookie: request.headers.get('cookie')
	});

	return {
		user: profile?.user ?? null,
		permissions: profile?.permissions ?? [],
		...shared
	};
};
