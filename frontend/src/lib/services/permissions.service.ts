import { api } from './client';

/**
 * All permissions API calls in one place - routes/types come straight from
 * the backend's Tuyau registry, nothing hand-declared.
 */
export const permissionsService = {
	list(params: { page?: number; perPage?: number; search?: string } = {}) {
		return api.request('permissions.permissions.index', { query: params }).safe();
	},

	get(id: number) {
		return api.request('permissions.permissions.show', { params: { id } }).safe();
	},

	create(body: { name: string; slug: string }) {
		return api.request('permissions.permissions.store', { body }).safe();
	},

	update(id: number, body: { name?: string; slug?: string }) {
		return api.request('permissions.permissions.update', { params: { id }, body }).safe();
	},

	remove(id: number) {
		return api.request('permissions.permissions.destroy', { params: { id } }).safe();
	}
};
