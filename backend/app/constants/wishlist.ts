/**
 * What counts towards a wishlist goal - the one question a player and a
 * collector answer differently about the same card.
 *
 * - `card`: the card in any printing from anywhere. A Store Showdown promo or a
 *   reprint in a later set is the same card on the table, so it counts.
 * - `set`: only the expansion's own printings, its plain, hyperspace, foil,
 *   showcase and prestige alike; a promo of the card does not.
 * - `version`: each version of the expansion's printings on its own - the
 *   normal one, the showcase, the prestige - with its finishes counting for it.
 * - `printing`: every printing on its own, foils and hyperspace included.
 */
export const WISH_COUNTINGS = ['card', 'set', 'version', 'printing'] as const
export type WishCounting = (typeof WISH_COUNTINGS)[number]

/** A playset; a goal asks for at most this many of each card. */
export const WISH_GOAL_MAX_COPIES = 3
