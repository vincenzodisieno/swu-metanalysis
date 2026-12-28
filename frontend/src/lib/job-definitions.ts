import { m } from '$lib/paraglide/messages';

/**
 * The dispatch form's own words, resolved here rather than sent by the API.
 *
 * `JOB_DEFINITIONS` describes what a job accepts - its key, its fields, their
 * types - and that description is the same in every language. The words around
 * it are not, and the backend has no idea which language the reader is in: it
 * answers a queue worker as readily as a browser.
 *
 * Switches rather than a lookup table, for jobLabel's reason: the labels are
 * Paraglide calls and have to be evaluated where the locale is reactive. The
 * English string the API sent is the fallback, so a job added to the registry
 * still shows up - untranslated, but present, which beats a blank row.
 */
export function jobDefinitionLabel(key: string, fallback: string): string {
	switch (key) {
		case 'import-melee':
			return m.jobs_def_import_melee();
		case 'import-cards':
			return m.jobs_def_import_cards();
		case 'backfill-card-prices':
			return m.jobs_def_backfill_card_prices();
		case 'import-card-prices':
			return m.jobs_def_import_card_prices();
		case 'import-cardmarket-prices':
			return m.jobs_name_import_cardmarket_prices();
		case 'import-articles':
			return m.jobs_def_import_articles();
		default:
			return fallback;
	}
}

/** Shared across jobs: a date range is a date range whichever job asks for one. */
export function jobFieldLabel(name: string, fallback: string): string {
	switch (name) {
		case 'dateRange':
			return m.jobs_field_date_range();
		case 'daysBack':
			return m.jobs_field_days_back();
		case 'sets':
			return m.jobs_field_sets();
		case 'locales':
			return m.jobs_field_locales();
		case 'targetMeleeLinks':
			return m.jobs_field_melee_links();
		default:
			return fallback;
	}
}

/**
 * The hint is per job, not per field: "days back" means ten days of prices in
 * one job and three days of tournaments in another, and the number that makes
 * sense differs with it.
 */
export function jobFieldHint(key: string, name: string, fallback?: string): string | undefined {
	switch (`${key}/${name}`) {
		case 'import-melee/dateRange':
			return m.jobs_hint_melee_date_range();
		case 'import-melee/daysBack':
			return m.jobs_hint_melee_days_back();
		case 'import-melee/targetMeleeLinks':
			return m.jobs_hint_melee_links();
		case 'import-cards/sets':
			return m.jobs_hint_cards_sets();
		case 'import-cards/locales':
			return m.jobs_hint_cards_locales();
		case 'backfill-card-prices/dateRange':
			return m.jobs_hint_backfill_date_range();
		case 'backfill-card-prices/daysBack':
			return m.jobs_hint_backfill_days_back();
		case 'import-card-prices/sets':
			return m.jobs_hint_prices_sets();
		case 'import-articles/locales':
			return m.jobs_hint_articles_locales();
		default:
			return fallback;
	}
}
