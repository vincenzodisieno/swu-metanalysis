/**
 * A whole list in an address, so that a verdict can be sent to somebody without an
 * account and without the site keeping the list.
 *
 * `SOR-10~SOR-22~SOR-46.51x2_SHD-7~SHD-120x1`: leader, base, main deck, sideboard. Cards
 * of one set follow each other by number, and three copies, the commonest count, go
 * without saying. Every character is one an address carries as it is.
 */
export type ListedPrinting = { id: string; count: number }

export type CodedList = {
  leader: { id: string } | null
  base: { id: string } | null
  deck: ListedPrinting[]
  sideboard: ListedPrinting[]
}

const USUAL_COUNT = 3
const PART = '~'
const SET = '_'
const CARD = '.'

export function encodeList(list: CodedList): string {
  const parts = [
    list.leader ? encodeCards([{ id: list.leader.id, count: USUAL_COUNT }]) : '',
    list.base ? encodeCards([{ id: list.base.id, count: USUAL_COUNT }]) : '',
    encodeCards(list.deck),
    encodeCards(list.sideboard),
  ]
  return parts.join(PART).replace(/~+$/, '')
}

/** Null for anything `encodeList` did not write: an address can be cut or mistyped. */
export function decodeList(code: string): CodedList | null {
  const parts = code.split(PART)
  if (parts.length > 4) return null

  const [leader, base, deck, sideboard] = [0, 1, 2, 3].map((index) => decodeCards(parts[index]))
  if (!leader || !base || !deck || !sideboard) return null
  if (leader.length > 1 || base.length > 1 || deck.length === 0) return null

  return {
    leader: leader[0] ? { id: leader[0].id } : null,
    base: base[0] ? { id: base[0].id } : null,
    deck,
    sideboard,
  }
}

function encodeCards(cards: ListedPrinting[]): string {
  const bySet = new Map<string, string[]>()
  for (const { id, count } of cards) {
    const [set, number] = id.split('_')
    const card = String(Number(number)) + (count === USUAL_COUNT ? '' : `x${count}`)
    bySet.set(set, [...(bySet.get(set) ?? []), card])
  }
  return [...bySet].map(([set, numbers]) => `${set}-${numbers.join(CARD)}`).join(SET)
}

function decodeCards(part: string | undefined): ListedPrinting[] | null {
  if (!part) return []

  const cards: ListedPrinting[] = []
  for (const group of part.split(SET)) {
    const [, set, numbers] = group.match(/^([A-Z0-9]{2,6})-([0-9x.]+)$/) ?? []
    if (!set) return null
    for (const card of numbers.split(CARD)) {
      const [, number, count] = card.match(/^(\d{1,4})(?:x(\d{1,2}))?$/) ?? []
      if (!number) return null
      cards.push({
        id: `${set}_${number.padStart(3, '0')}`,
        count: count ? Number(count) : USUAL_COUNT,
      })
    }
  }
  return cards
}
