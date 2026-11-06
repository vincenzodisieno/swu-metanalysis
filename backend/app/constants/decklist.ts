/**
 * A decklist as somebody pastes it, read into counts and names.
 *
 * Three shapes, because people paste whatever their tool gave them:
 *
 * - swudb's JSON (`{ leader, base, deck, sideboard }`), whose cards are set
 *   and number rather than names - `SOR_042`;
 * - the text most sites copy out: section headings (Leader, Base, Deck or Main,
 *   Sideboard), each followed by a count and a name per line;
 * - bare lines with no headings at all, which are all main deck until the
 *   leader and the base are recognised by their card type, after resolution.
 *
 * Names are kept as written. They are matched later through `cardKey`, which
 * already reads "Wicket | Few Greater Battles to Fight" and "Wicket - Few
 * Greater Battles to Fight" as the same card, so nothing here tries to.
 */

export type ParsedSlot = {
  /** As written, for text; null for a swudb card, which has an id instead. */
  name: string | null
  /** As swudb writes it, `SOR_042`; null for a card given by name. */
  id: string | null
  quantity: number
}

export type ParsedDeck = {
  leader: ParsedSlot | null
  base: ParsedSlot | null
  main: ParsedSlot[]
  side: ParsedSlot[]
}

export type ParseResult =
  { ok: true; deck: ParsedDeck } | { ok: false; reason: 'empty' | 'unreadable' }

/** The longest list worth reading: a deck, a sideboard and room for a mess. */
export const DECKLIST_MAX_LENGTH = 20_000

const SWUDB_ID = /^[A-Z0-9]{2,6}_\d{1,4}$/i

type Section = 'leader' | 'base' | 'main' | 'side'

const HEADINGS: Record<string, Section> = {
  leader: 'leader',
  leaders: 'leader',
  base: 'base',
  bases: 'base',
  deck: 'main',
  main: 'main',
  maindeck: 'main',
  sideboard: 'side',
  side: 'side',
  sidedeck: 'side',
}

/** "3 Name", "3x Name", "3 x Name" - and "Name x3", which some tools write. */
const COUNT_FIRST = /^(\d{1,2})\s*[xX]?\s+(.+)$/
const COUNT_LAST = /^(.+?)\s+[xX]\s?(\d{1,2})$/

function parseJson(text: string): ParseResult {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
  if (!value || typeof value !== 'object') return { ok: false, reason: 'unreadable' }

  const json = value as Record<string, unknown>
  const slot = (entry: unknown): ParsedSlot | null => {
    if (!entry || typeof entry !== 'object') return null
    const { id, count } = entry as { id?: unknown; count?: unknown }
    if (typeof id !== 'string' || !SWUDB_ID.test(id)) return null
    const quantity = Number(count ?? 1)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null
    return { name: null, id: id.toUpperCase(), quantity }
  }
  const list = (entries: unknown) =>
    Array.isArray(entries)
      ? entries.map(slot).filter((entry): entry is ParsedSlot => entry !== null)
      : []

  const deck: ParsedDeck = {
    leader: slot(json.leader),
    base: slot(json.base),
    main: list(json.deck),
    side: list(json.sideboard),
  }
  if (deck.main.length === 0 && !deck.leader) return { ok: false, reason: 'unreadable' }
  return { ok: true, deck }
}

export function parseDecklist(input: string): ParseResult {
  const text = input.slice(0, DECKLIST_MAX_LENGTH).trim()
  if (!text) return { ok: false, reason: 'empty' }
  if (text.startsWith('{')) return parseJson(text)

  const deck: ParsedDeck = { leader: null, base: null, main: [], side: [] }
  let section: Section = 'main'
  let read = 0

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('//') || line.startsWith('#')) continue

    const heading = HEADINGS[line.toLowerCase().replace(/[\s:()0-9-]+/g, '')]
    if (heading && !COUNT_FIRST.test(line)) {
      section = heading
      continue
    }

    const first = COUNT_FIRST.exec(line)
    const last = first ? null : COUNT_LAST.exec(line)
    const quantity = Number(first?.[1] ?? last?.[2] ?? 1)
    const name = (first?.[2] ?? last?.[1] ?? line).trim()
    if (!name || quantity < 1) continue
    read += 1

    const slot: ParsedSlot = { name, id: null, quantity }
    if (section === 'leader') deck.leader ??= { ...slot, quantity: 1 }
    else if (section === 'base') deck.base ??= { ...slot, quantity: 1 }
    else deck[section].push(slot)
  }

  return read === 0 ? { ok: false, reason: 'unreadable' } : { ok: true, deck }
}
