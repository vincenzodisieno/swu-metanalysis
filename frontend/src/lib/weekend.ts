import { previousWeek } from '$shared/weeks';

/**
 * The weekend a reader means by "this weekend": a week holds its own at the end, so
 * from Monday to Friday the current one has not happened yet and the last one is meant.
 */
export function currentWeekend(now = new Date()): { day: string; live: boolean } {
	const today = now.toISOString().slice(0, 10);
	const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
	const underway = weekday === SATURDAY || weekday === SUNDAY;
	return {
		day: underway ? today : previousWeek(today),
		// Monday included: it is when organisers publish what they had not yet.
		live: underway || weekday === MONDAY
	};
}

const SUNDAY = 0;
const MONDAY = 1;
const SATURDAY = 6;
