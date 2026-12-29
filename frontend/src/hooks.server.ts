import type { Handle, HandleServerError } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { getTextDirection } from '$lib/paraglide/runtime';
import { paraglideMiddleware } from '$lib/paraglide/server';
import { reportRenderError } from '$lib/server/api';

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.request = request;

		return resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
		});
	});

/** The API's answers carry these already, from its own shield. */
const PROTECTIONS = {
	// The site only over https, for as long as the API asks.
	'strict-transport-security': 'max-age=15552000',
	// A file is what it is served as, never what a browser guesses it to be.
	'x-content-type-options': 'nosniff',
	// Nobody shows the site inside theirs, with something of their own drawn over it.
	'x-frame-options': 'DENY'
};

const handleProtections: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	for (const [name, value] of Object.entries(PROTECTIONS)) response.headers.set(name, value);
	return response;
};

export const handle: Handle = sequence(handleProtections, handleParaglide);

export const handleError: HandleServerError = ({ error, event, status, message }) => {
	// Below 500 it is the request that was wrong, not the page: an address that does not exist,
	// or a robot posting a form to a site that has none.
	if (status >= 500) {
		console.error(error);
		void reportRenderError(error, event);
	}
	return { message };
};
