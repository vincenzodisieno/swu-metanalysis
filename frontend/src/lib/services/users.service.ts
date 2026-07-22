import { api } from './client';

/**
 * All users API calls in one place - routes/types come straight from the
 * backend's Tuyau registry, nothing hand-declared.
 */
export const usersService = {
	list(params: { page?: number; perPage?: number; search?: string } = {}) {
		return api.request('users.users.index', { query: params }).safe();
	},

	get(id: number) {
		return api.request('users.users.show', { params: { id } }).safe();
	},

	create(body: { fullName: string | null; email: string; password: string; roleIds?: number[] }) {
		return api.request('users.users.store', { body }).safe();
	},

	update(
		id: number,
		body: { fullName?: string | null; email?: string; password?: string; roleIds?: number[] }
	) {
		return api.request('users.users.update', { params: { id }, body }).safe();
	},

	remove(id: number) {
		return api.request('users.users.destroy', { params: { id } }).safe();
	}
};
