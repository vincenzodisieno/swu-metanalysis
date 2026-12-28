import type { Handle, HandleServerError } from '@sveltejs/kit';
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

export const handle: Handle = handleParaglide;

export const handleError: HandleServerError = ({ error, event, status, message }) => {
	// Below 500 it is the request that was wrong, not the page: an address that does not exist,
	// or a robot posting a form to a site that has none.
	if (status >= 500) {
		console.error(error);
		void reportRenderError(error, event);
	}
	return { message };
};
