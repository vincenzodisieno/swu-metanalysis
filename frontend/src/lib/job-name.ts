import { m } from '$lib/paraglide/messages';
import { JOB_NAMES, type JobName } from '$shared/jobs';

/**
 * The class name `job_runs.job_name` stores is an implementation detail, so
 * every surface that shows a job - list, detail, live toast - resolves it here
 * rather than leaking `ImportMeleeTournaments` to the reader.
 *
 * A function, not a map: the labels are Paraglide calls and have to be
 * evaluated where the locale is reactive.
 */
export function jobLabel(name: string | null | undefined): string {
	switch (name) {
		case 'ImportMeleeTournaments':
			return m.jobs_name_import_melee_tournaments();
		case 'ImportSwuCards':
			return m.jobs_name_import_swu_cards();
		case 'ImportCardPrices':
			return m.jobs_name_import_card_prices();
		case 'BackfillCardPrices':
			return m.jobs_name_backfill_card_prices();
		case 'ImportCardmarketPrices':
			return m.jobs_name_import_cardmarket_prices();
		case 'ImportSwuArticles':
			return m.jobs_name_import_swu_articles();
		// job_runs keeps rows for jobs since dropped from JOB_NAMES; showing the
		// stored class name beats showing a blank cell.
		default:
			return name ?? '';
	}
}

export function jobNameOptions(): { value: JobName; label: string }[] {
	return JOB_NAMES.map((value) => ({ value, label: jobLabel(value) }));
}
