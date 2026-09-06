import { error } from '@sveltejs/kit';
import { loadWeek } from '$lib/server/weekly';
import type { PageServerLoad } from './$types';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const load: PageServerLoad = (event) => {
	// Checked here rather than left to the API: a week is part of the address,
	// and an address that is not a date is a wrong address, not a bad request.
	if (!ISO_DATE.test(event.params.week)) error(404, 'Not found');

	return loadWeek(event, event.params.week);
};
