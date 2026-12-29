/**
 * Structured data, for the few things on this site that genuinely are a type
 * something else already understands.
 *
 * Only where it is true: a tournament is a `SportsEvent`, the meta tables are a
 * `Dataset`, and the site itself has a publisher. Nothing here is marked up as
 * a `Product` or carries a `Review` or an `AggregateRating` - those are the
 * markers that get a site penalised when they describe something that is not
 * what they say, and a win rate is not a star rating.
 *
 * Built on the server so it ships with the document, and typed as a plain
 * object so it survives being serialised into `data`.
 */
import { INSTAGRAM_PAGE } from '$lib/instagram';
import { m } from '$lib/paraglide/messages';

export type JsonLd = Record<string, unknown>;

export function organization(origin: string, name: string): JsonLd {
	return {
		'@context': 'https://schema.org',
		'@type': 'Organization',
		name: name,
		url: origin,
		sameAs: [INSTAGRAM_PAGE]
	};
}

export function website(origin: string, name: string, description: string): JsonLd {
	return {
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: name,
		url: origin,
		description: description
	};
}

/** A page of numbers that were measured rather than asserted. */
export function dataset(origin: string, path: string, name: string, description: string): JsonLd {
	return {
		'@context': 'https://schema.org',
		'@type': 'Dataset',
		name: name,
		description: description,
		url: `${origin}${path}`,
		isAccessibleForFree: true,
		creator: { '@type': 'Organization', name: m.app_name(), url: origin }
	};
}

export function sportsEvent(
	origin: string,
	path: string,
	event: { name: string; date: string | null; place: string; players: number | null }
): JsonLd {
	return {
		'@context': 'https://schema.org',
		'@type': 'SportsEvent',
		name: event.name,
		// Omitted rather than emitted empty where an event has no date on it:
		// `startDate` is what makes this type useful, and a blank one is worse
		// than none.
		...(event.date === null ? {} : { startDate: event.date }),
		url: `${origin}${path}`,
		eventStatus: 'https://schema.org/EventScheduled',
		eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
		location: { '@type': 'Place', name: event.place },
		...(event.players === null ? {} : { maximumAttendeeCapacity: event.players })
	};
}

/** Where a page sits, so a search result can show the path rather than the URL. */
export function breadcrumbs(origin: string, trail: { name: string; path: string }[]): JsonLd {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: trail.map((step, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: step.name,
			item: `${origin}${step.path}`
		}))
	};
}
