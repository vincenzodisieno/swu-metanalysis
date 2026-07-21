import { api } from './client';
import type { JobRunStatus } from '$shared/job_runs';

/**
 * All job run API calls in one place - routes/types come straight from the
 * backend's Tuyau registry, nothing hand-declared. Job runs are read-only
 * (system-managed audit trail), so only list/get are exposed.
 */
export const jobRunsService = {
	list(params: { page?: number; perPage?: number; status?: JobRunStatus; search?: string } = {}) {
		return api.request('jobRuns.job_runs.index', { query: params }).safe();
	},

	get(id: number) {
		return api.request('jobRuns.job_runs.show', { params: { id } }).safe();
	}
};
