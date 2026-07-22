import { api } from './client';

/**
 * All roles API calls in one place - routes/types come straight from the
 * backend's Tuyau registry, nothing hand-declared.
 */
export const rolesService = {
	list(params: { page?: number; perPage?: number; search?: string } = {}) {
		return api.request('roles.roles.index', { query: params }).safe();
	},

	get(id: number) {
		return api.request('roles.roles.show', { params: { id } }).safe();
	},

	create(body: { name: string; slug: string; permissionIds?: number[] }) {
		return api.request('roles.roles.store', { body }).safe();
	},

	update(id: number, body: { name?: string; slug?: string; permissionIds?: number[] }) {
		return api.request('roles.roles.update', { params: { id }, body }).safe();
	},

	remove(id: number) {
		return api.request('roles.roles.destroy', { params: { id } }).safe();
	}
};
