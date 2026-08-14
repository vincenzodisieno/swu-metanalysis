/**
 * Country names, as scraped, resolved to a flag.
 *
 * `tournaments.country` is whatever competitivehub printed after the last comma
 * of the venue line - a human-written English country name, never a code. So
 * the lookup has to run name-to-code, which `Intl.DisplayNames` only does in
 * the other direction; the reverse index below is built once from it instead of
 * shipping a country table this app would then have to maintain.
 *
 * Flags stay files rather than becoming part of the bundle: `no-inline` is what
 * makes that true, since every flag is well under the size Vite would otherwise
 * turn into a data URI - 267 of them inlined is a quarter of a megabyte of
 * JavaScript to show one flag. With it, the bundle carries 267 short URLs and
 * the browser fetches only the handful a page actually shows.
 */
const FLAG_URLS: Record<string, string> = Object.fromEntries(
	Object.entries(
		import.meta.glob('../../node_modules/country-flag-icons/3x2/*.svg', {
			query: '?url&no-inline',
			import: 'default',
			eager: true
		})
	).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), url as string])
);

/**
 * Spellings that reach us and that `Intl.DisplayNames` does not answer to:
 * short forms, older official names, and the four UK nations, which melee and
 * competitivehub both use in place of "United Kingdom" and which have their own
 * flags in the set.
 */
const ALIASES: Record<string, string> = {
	usa: 'US',
	us: 'US',
	'u s a': 'US',
	'united states of america': 'US',
	uk: 'GB',
	'u k': 'GB',
	'great britain': 'GB',
	england: 'GB-ENG',
	scotland: 'GB-SCT',
	wales: 'GB-WLS',
	'northern ireland': 'GB-NIR',
	'czech republic': 'CZ',
	'south korea': 'KR',
	'north korea': 'KP',
	'republic of korea': 'KR',
	russia: 'RU',
	vietnam: 'VN',
	taiwan: 'TW',
	'hong kong': 'HK',
	holland: 'NL',
	'the netherlands': 'NL',
	'united arab emirates': 'AE',
	'ivory coast': 'CI',
	'cape verde': 'CV',
	'east timor': 'TL',
	turkey: 'TR',
	swaziland: 'SZ',
	macedonia: 'MK',
	burma: 'MM',
	'bosnia and herzegovina': 'BA',
	bosnia: 'BA',
	'dominican republic': 'DO',
	'costa rica': 'CR',
	'puerto rico': 'PR',
	'new zealand': 'NZ',
	'south africa': 'ZA',
	'saudi arabia': 'SA',
	'sri lanka': 'LK',
	'el salvador': 'SV',
	'trinidad and tobago': 'TT',
	'papua new guinea': 'PG',
	singapore: 'SG',
	philippines: 'PH',
	'the philippines': 'PH',
	// The venue line is typed by the organiser, so its spelling is theirs:
	// "Phillippines" is what actually arrives, and the neighbouring slips of the
	// same word cost nothing to accept alongside it.
	phillippines: 'PH',
	phillipines: 'PH',
	philipines: 'PH'
};

/** Case, accents and punctuation all vary between sources; none of them mean anything here. */
function normalize(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z]+/g, ' ')
		.trim();
}

let byName: Map<string, string> | null = null;

function index(): Map<string, string> {
	if (byName) return byName;

	const map = new Map<string, string>();
	// Both app locales: the country arrives in English today, but a page
	// rendered in Italian is the obvious place for an Italian name to turn up.
	for (const locale of ['en', 'it']) {
		const display = new Intl.DisplayNames([locale], { type: 'region' });
		for (const code of Object.keys(FLAG_URLS)) {
			// Subdivision and pseudo codes (GB-ENG, EU, XK) are not regions; asking
			// for their display name throws or echoes the code back.
			if (code.length !== 2) continue;
			let name: string | undefined;
			try {
				name = display.of(code);
			} catch {
				continue;
			}
			if (name && name !== code) map.set(normalize(name), code);
		}
	}
	// Last, so an alias always beats the canonical name it replaces.
	for (const [name, code] of Object.entries(ALIASES)) map.set(normalize(name), code);

	byName = map;
	return map;
}

/**
 * The flag for a country name, a two-letter code, or a full venue line - the
 * country of "Las Vegas, NV, United States" is the tail, the same rule the
 * scraper itself applies. Null when nothing matches, which is the caller's cue
 * to render the text alone rather than a broken image.
 */
export function flagUrl(country: string | null | undefined): string | null {
	const raw = country?.trim();
	if (!raw) return null;

	const upper = raw.toUpperCase();
	if (raw.length === 2 && FLAG_URLS[upper]) return FLAG_URLS[upper];

	const tail = raw.includes(',') ? raw.slice(raw.lastIndexOf(',') + 1) : raw;
	const code = index().get(normalize(tail));
	return code ? (FLAG_URLS[code] ?? null) : null;
}
