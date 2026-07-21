import { createTuyau } from '@tuyau/core/client';
import { PUBLIC_API_URL } from '$env/static/public';
import { registry } from '$api-registry';
import { getToken } from './token';

/**
 * Fully-typed API client generated from the backend's routes (see
 * adonisrc.ts's generateRegistry hook). Request/response/error shapes
 * come straight from the backend's validators, controllers and
 * transformers - there is nothing to keep in sync by hand.
 *
 * Regenerated whenever the backend dev server runs a route scan
 * (`node ace serve` in backend/). Run it after adding/changing routes.
 */
export const api = createTuyau({
	registry,
	baseUrl: PUBLIC_API_URL,
	hooks: {
		beforeRequest: [
			(request) => {
				const token = getToken();
				if (token) request.headers.set('Authorization', `Bearer ${token}`);
			}
		]
	}
});
