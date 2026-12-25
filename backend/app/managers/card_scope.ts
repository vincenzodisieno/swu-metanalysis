import { cardKey } from '#constants/cards'
import type { ListFilter } from '#constants/list_query'

/** Past this a filter names a whole deck, and each card is a subquery of its own. */
const CARDS_IN_A_FILTER = 8

export type WantedCard = { plays: string; binding: string | number }

/**
 * The cards a filter asks about, each as the condition "this list plays it", with one `?`
 * where its binding goes.
 *
 * A card is named by its catalog id or by its printed name, so that an address somebody
 * shares can be read. Compared on the full key, subtitle included: five different units
 * are called Luke Skywalker.
 */
export function wantedCards(filter: ListFilter, entries = 'entries'): WantedCard[] {
  const values = Array.isArray(filter.value) ? filter.value : [filter.value]
  const wanted: WantedCard[] = []
  for (const value of values.slice(0, CARDS_IN_A_FILTER)) {
    const id = Number(value)
    if (Number.isInteger(id) && id > 0) {
      const key = '(select key from cards where id = ?)'
      wanted.push({ plays: playsCard(entries, key), binding: id })
    } else if (typeof value === 'string' && cardKey(value) !== '') {
      wanted.push({ plays: playsCard(entries, '?'), binding: cardKey(value) })
    }
  }
  return wanted
}

const playsCard = (entries: string, key: string) => `exists (
  select 1 from deck_cards dc
  join cards c on c.id = dc.card_id
  where dc.entry_id = ${entries}.id and dc.zone = 'main' and c.key = ${key}
)`
