/**
 * Just enough cron to build and read back the four schedules anyone actually
 * asks for, so the form can be a form.
 *
 * Deliberately not a general cron parser. Anything it does not recognise is
 * handed to the expression field untouched rather than approximated - a
 * builder that silently rewrote `0 6 * * 1-5` into something else would be
 * worse than one that admits it cannot draw it.
 */

import { m } from '$lib/paraglide/messages';

export const CRON_MODES = ['daily', 'weekly', 'monthly', 'interval', 'custom'] as const;

export type CronMode = (typeof CRON_MODES)[number];

export type CronSpec = {
	mode: CronMode;
	hour: number;
	minute: number;
	/** Cron numbering, so Sunday is 0. The picker orders them Monday first. */
	weekdays: number[];
	dayOfMonth: number;
	everyHours: number;
	/** Only read in `custom` mode; kept so switching away and back is lossless. */
	expression: string;
};

export const DEFAULT_CRON: CronSpec = {
	mode: 'daily',
	hour: 6,
	minute: 0,
	weekdays: [1],
	dayOfMonth: 1,
	everyHours: 6,
	expression: '0 6 * * *'
};

/** Monday first: this is a scheduling control, and a week that starts on Sunday
 *  puts the weekend on both ends of the row. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, Math.trunc(Number.isFinite(value) ? value : min)));

export function buildCron(spec: CronSpec): string {
	const minute = clamp(spec.minute, 0, 59);
	const hour = clamp(spec.hour, 0, 23);

	switch (spec.mode) {
		case 'daily':
			return `${minute} ${hour} * * *`;
		case 'weekly': {
			// An empty selection would build `* * * *`, which runs every minute.
			const days = spec.weekdays.length > 0 ? [...spec.weekdays].sort((a, b) => a - b) : [1];
			return `${minute} ${hour} * * ${days.join(',')}`;
		}
		case 'monthly':
			return `${minute} ${hour} ${clamp(spec.dayOfMonth, 1, 31)} * *`;
		case 'interval':
			return `${minute} */${clamp(spec.everyHours, 1, 23)} * * *`;
		case 'custom':
			return spec.expression.trim();
	}
}

const INTEGER = /^\d{1,2}$/;
const DAY_LIST = /^[0-6](,[0-6])*$/;
const STEP = /^\*\/(\d{1,2})$/;

export function parseCron(expression: string): CronSpec {
	const fields = expression.trim().split(/\s+/);
	const fallback: CronSpec = { ...DEFAULT_CRON, mode: 'custom', expression: expression.trim() };
	if (fields.length !== 5) return fallback;

	const [minute, hour, dayOfMonth, month, weekday] = fields;
	if (!INTEGER.test(minute) || month !== '*') return fallback;

	const base = { ...DEFAULT_CRON, minute: Number(minute), expression: expression.trim() };

	const step = STEP.exec(hour);
	if (step && dayOfMonth === '*' && weekday === '*') {
		return { ...base, mode: 'interval', everyHours: clamp(Number(step[1]), 1, 23) };
	}

	if (!INTEGER.test(hour)) return fallback;
	const withTime = { ...base, hour: Number(hour) };

	if (dayOfMonth === '*' && weekday === '*') return { ...withTime, mode: 'daily' };
	if (dayOfMonth === '*' && DAY_LIST.test(weekday)) {
		return { ...withTime, mode: 'weekly', weekdays: weekday.split(',').map(Number) };
	}
	if (weekday === '*' && INTEGER.test(dayOfMonth)) {
		return { ...withTime, mode: 'monthly', dayOfMonth: clamp(Number(dayOfMonth), 1, 31) };
	}

	return fallback;
}

/** `06:00`, in the reader's own locale. */
export function formatTime(hour: number, minute: number, locale: string): string {
	const date = new Date(2000, 0, 1, clamp(hour, 0, 23), clamp(minute, 0, 59));
	return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

/** Short weekday names in the reader's locale, keyed by cron's own numbering. */
export function weekdayLabel(day: number, locale: string): string {
	// 2024-01-07 was a Sunday, so adding the cron number lands on that weekday.
	const date = new Date(Date.UTC(2024, 0, 7 + day));
	return date.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' });
}

/**
 * The schedule as a sentence.
 *
 * Lives here rather than in the builder because the list of existing schedules
 * needs the same sentence, and a second spelling of it would drift.
 */
export function describeSpec(spec: CronSpec, locale: string): string {
	const time = formatTime(spec.hour, spec.minute, locale);

	switch (spec.mode) {
		case 'daily':
			return m.cron_describe_daily({ time });
		case 'weekly': {
			if (spec.weekdays.length === 0) return m.cron_describe_weekly_none();
			const days = [...spec.weekdays]
				.sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b))
				.map((day) => weekdayLabel(day, locale))
				.join(', ');
			return m.cron_describe_weekly({ days, time });
		}
		case 'monthly':
			return m.cron_describe_monthly({ day: spec.dayOfMonth, time });
		case 'interval':
			return m.cron_describe_interval({ hours: spec.everyHours, minute: spec.minute });
		case 'custom':
			return m.cron_describe_custom();
	}
}

export const describeCron = (expression: string, locale: string) =>
	describeSpec(parseCron(expression), locale);
