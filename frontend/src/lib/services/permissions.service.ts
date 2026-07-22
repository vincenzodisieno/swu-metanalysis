import { api } from './client';

/**
 * All permissions API calls in one place - routes/types come straight from
 * the backend's Tuyau registry, nothing hand-declared. Permissions are
 * code-defined (seeded from constants), so the API is read-only: no
 * create/update/delete.
 */
export const permissionsService = {
	list(params: { page?: number; perPage?: number; search?: string } = {}) {
		return api.request('permissions.permissions.index', { query: params }).safe();
	},

	get(id: number) {
		return api.request('permissions.permissions.show', { params: { id } }).safe();
	}
};
