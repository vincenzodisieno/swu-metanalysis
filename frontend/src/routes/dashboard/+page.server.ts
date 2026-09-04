import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * The dashboard used to live here and is now the home page.
 *
 * Kept as a permanent redirect rather than deleted: the address has been the
 * app's landing page for its whole life, so it is in bookmarks and in links
 * people sent each other. 308 rather than 302 because the move is permanent and
 * whoever follows it should stop coming back.
 */
export const load: PageServerLoad = () => redirect(308, '/');
