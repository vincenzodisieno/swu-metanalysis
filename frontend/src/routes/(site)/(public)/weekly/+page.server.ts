import { loadWeek } from '$lib/server/weekly';
import type { PageServerLoad } from './$types';

/** The newest week there is, which is what "this week" has to mean on a Monday. */
export const load: PageServerLoad = (event) => loadWeek(event);
