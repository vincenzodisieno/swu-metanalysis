import { createTuyau } from '@tuyau/core/client';
import { registry } from '$api-registry';

export const api = createTuyau({
	registry,
	baseUrl: typeof window !== 'undefined' ? window.location.origin : '/'
});
