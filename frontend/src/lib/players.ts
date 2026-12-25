import type { Registry } from '$api-registry/schema';

type Player = Registry['players.players.show']['types']['response']['data'];

export type SetRecord = {
	set: string;
	tournaments: number;
	games: number;
	winPercentage: number | null;
	best: number | null;
};

/**
 * A career cut by set, because its total mixes games that were not the same game: a
 * player who went from 45% to 62% when the set rotated reads the same as one who has been
 * at 53% all along.
 *
 * The events arrive newest first, which is also the order to show the sets in.
 */
export function recordsBySet(events: Player['tournaments']): SetRecord[] {
	const records = new Map<string, SetRecord & { wins: number }>();
	for (const event of events) {
		let record = records.get(event.set);
		if (!record) {
			record = {
				set: event.set,
				tournaments: 0,
				games: 0,
				wins: 0,
				winPercentage: null,
				best: null
			};
			records.set(event.set, record);
		}
		record.tournaments += 1;
		record.wins += event.wins;
		record.games += event.wins + event.losses + event.draws;
		record.winPercentage = record.games > 0 ? (record.wins / record.games) * 100 : null;
		if (event.placement !== null && (record.best === null || event.placement < record.best)) {
			record.best = event.placement;
		}
	}
	return [...records.values()];
}
