import { m } from '$lib/paraglide/messages';
import type { WishCounting } from '$shared/wishlist';

type Goal = { set: string | null; setName: string | null; copies: number; counting: WishCounting };

export const COUNTINGS: {
	counting: WishCounting;
	title: () => string;
	short: () => string;
	hint: () => string;
}[] = [
	{
		counting: 'card',
		title: m.wishlist_counting_card,
		short: m.wishlist_counting_card_short,
		hint: m.wishlist_counting_card_hint
	},
	{
		counting: 'set',
		title: m.wishlist_counting_set,
		short: m.wishlist_counting_set_short,
		hint: m.wishlist_counting_set_hint
	},
	{
		counting: 'version',
		title: m.wishlist_counting_version,
		short: m.wishlist_counting_version_short,
		hint: m.wishlist_counting_version_hint
	},
	{
		counting: 'printing',
		title: m.wishlist_counting_printing,
		short: m.wishlist_counting_printing_short,
		hint: m.wishlist_counting_printing_hint
	}
];

/** What one unit of a goal is, in the goal's own sentence. */
const unitOf = (counting: WishCounting) =>
	counting === 'version'
		? m.wishlist_unit_version()
		: counting === 'printing'
			? m.wishlist_unit_printing()
			: m.wishlist_unit_card();

/** "3 di ogni carta · Legends of the Force" - the goal read out as the reader set it. */
export function goalTitle(goal: Goal): string {
	return m.wishlist_goal_title({
		copies: goal.copies,
		unit: unitOf(goal.counting),
		set: goal.set ? (goal.setName ?? goal.set) : m.wishlist_goal_all_sets()
	});
}

export function countingOf(counting: WishCounting) {
	return COUNTINGS.find((entry) => entry.counting === counting) ?? COUNTINGS[0];
}

export const money = (price: { amount: number; currency: string }) =>
	new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency }).format(
		price.amount
	);
