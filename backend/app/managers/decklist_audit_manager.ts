import transactionService from '#services/transaction_service'
import CardManager from '#managers/card_manager'
import type Card from '#models/card'
import DeckCard from '#models/deck_card'
import Entry from '#models/entry'
import { cardKey } from '#constants/cards'
import { streamDecklistPages } from '#managers/scraper_manager'
import {
  BASE_LIMIT,
  isUnnamedDeck,
  LEADER_LIMIT,
  looksLikeCardName,
  namesArchetype,
  type DecklistData,
} from '#constants/matches'
import type { IsoDate } from '#constants/weeks'

type StoredList = {
  id: number
  url: string
  state: string
  leader: string
  base: string
  slots: { name: string; quantity: number; zone: string }[]
}

export type VerifyReport = {
  checked: number
  agreed: number
  /** Pages that could not be fetched at all; not a disagreement. */
  failed: number
  divergent: { entryId: number; url: string; notes: string[] }[]
}

// Leader and base compare through `cardKey`, as on import, so case or spacing
// differences do not bury real ones.
function compareList(entry: StoredList, list: DecklistData): string[] {
  const notes: string[] = []

  if (list.state !== entry.state) {
    notes.push(`state: stored ${entry.state}, page says ${list.state}`)
  }

  // A page that no longer serves the list says nothing about the archive.
  if (list.state === 'absent' && list.mainDeck.length === 0) return notes

  for (const [label, mine, theirs] of [
    ['leader', entry.leader, list.leader],
    ['base', entry.base, list.base],
  ] as const) {
    if (theirs !== 'Unknown' && cardKey(mine) !== cardKey(theirs)) {
      notes.push(`${label}: stored "${mine}", page says "${theirs}"`)
    }
  }

  for (const zone of ['main', 'side'] as const) {
    const stored = new Map(
      entry.slots.filter((slot) => slot.zone === zone).map((slot) => [slot.name, slot.quantity])
    )
    const page = new Map(
      (zone === 'main' ? list.mainDeck : list.sideboard).map((card) => [card.name, card.quantity])
    )

    for (const [name, quantity] of page) {
      const held = stored.get(name)
      if (held === undefined) notes.push(`${zone}: page has "${name}", the archive does not`)
      else if (held !== quantity) {
        notes.push(`${zone}: "${name}" stored ${held}, page says ${quantity}`)
      }
    }
    for (const name of stored.keys()) {
      if (!page.has(name)) notes.push(`${zone}: archive has "${name}", the page does not`)
    }
  }

  return notes
}

export type DecklistCensusRow = {
  /** The set the events belong to, or `—` where they name none. */
  set: string
  entries: number
  complete: number
  partial: number
  invalid: number
  /** Published a link we could not read anything from. */
  unread: number
  /** No link at all: the player never published one. */
  unpublished: number
  /** Neither leader nor base resolved to a card. */
  unknownArchetype: number
  /** Card rows written under a name the catalog does not hold. */
  unresolvedCards: number
}

/**
 * Archive maintenance: where the decklist holes are. Split by set, so a scrape
 * broken by a page redesign stands out from melee's usual background.
 */
export default class DecklistAuditManager {
  async census(options: { from?: IsoDate; to?: IsoDate; format?: string } = {}) {
    const trx = transactionService.getTransaction()

    // '' means "no bound" (bindings cannot be null). Every use goes through
    // nullif: Postgres may still evaluate `''::date` across an `or`.
    const result = await trx.rawQuery(
      `select coalesce(nullif(t."set", ''), '—') as "set",
              count(*)::int as entries,
              count(*) filter (where e.deck_state = 'complete')::int as complete,
              count(*) filter (where e.deck_state = 'partial')::int as partial,
              count(*) filter (where e.deck_state = 'invalid')::int as invalid,
              count(*) filter (
                where e.deck_state = 'absent' and coalesce(e.decklist_url, '') <> ''
              )::int as unread,
              count(*) filter (
                where e.deck_state = 'absent' and coalesce(e.decklist_url, '') = ''
              )::int as unpublished,
              count(*) filter (
                where e.leader_card_id is null and e.base_card_id is null
              )::int as "unknownArchetype",
              coalesce(sum((
                select count(*) from deck_cards dc
                where dc.entry_id = e.id and dc.card_id is null
              )), 0)::int as "unresolvedCards"
       from entries e
       join tournaments t on t.id = e.tournament_id
       where (nullif(:from, '')::date is null or t."date" >= nullif(:from, '')::date)
         and (nullif(:to, '')::date is null or t."date" <= nullif(:to, '')::date)
         and (nullif(:format, '') is null or t.format = :format)
       group by 1
       order by 1`,
      { from: options.from ?? '', to: options.to ?? '', format: options.format ?? '' }
    )

    return (result.rows as Record<string, unknown>[]).map((row): DecklistCensusRow => ({
      set: String(row.set),
      entries: Number(row.entries ?? 0),
      complete: Number(row.complete ?? 0),
      partial: Number(row.partial ?? 0),
      invalid: Number(row.invalid ?? 0),
      unread: Number(row.unread ?? 0),
      unpublished: Number(row.unpublished ?? 0),
      unknownArchetype: Number(row.unknownArchetype ?? 0),
      unresolvedCards: Number(row.unresolvedCards ?? 0),
    }))
  }

  async rereadable(options: { from?: IsoDate; to?: IsoDate; format?: string } = {}) {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select e.id, e.decklist_url as url, t.id as "tournamentId"
       from entries e
       join tournaments t on t.id = e.tournament_id
       where coalesce(e.decklist_url, '') <> ''
         and (nullif(:from, '')::date is null or t."date" >= nullif(:from, '')::date)
         and (nullif(:to, '')::date is null or t."date" <= nullif(:to, '')::date)
         and (nullif(:format, '') is null or t.format = :format)
       order by t."date" desc, e.id`,
      { from: options.from ?? '', to: options.to ?? '', format: options.format ?? '' }
    )

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      id: Number(row.id),
      url: String(row.url),
      tournamentId: Number(row.tournamentId),
    }))
  }

  /**
   * Re-applies today's name rules to stored data without asking melee: re-resolves
   * cards, applies the length limits, makes archetypes consistent. Names are
   * resolved once for the archive: few distinct names sit behind many rows.
   */
  async reapply(): Promise<{ rows: number; entries: number; cleared: number }> {
    const trx = transactionService.getTransaction()

    const names = await trx.rawQuery(
      `select name from deck_cards group by name
       union
       select leader_name from entries where leader_name <> 'Unknown'
       union
       select base_name from entries where base_name <> 'Unknown'`
    )

    const labels = (names.rows as { name: string }[]).map((row) => row.name)
    const byName = await new CardManager().resolveByName(labels)

    /*
     * One `unnest` update: `deck_cards` has no index on `name` alone, so one
     * update per name meant a full scan each. Only rows whose slug places no
     * printing (empty or melee's `unknown-card-`); hand-set rows are left alone.
     */
    // 0 stands for "no card" (array bindings cannot hold null); nullif restores it.
    const wanted = labels.map((label) => byName.get(cardKey(label))?.id ?? 0)

    const updated = await trx.rawQuery(
      `update deck_cards dc
       set card_id = nullif(v.card_id, 0)
       from (
         select unnest(:names::text[]) as name, unnest(:ids::int[]) as card_id
       ) v
       where dc.name = v.name
         and (dc.melee_slug = '' or dc.melee_slug like 'unknown-card-%')
         and not dc.manual
         and dc.card_id is distinct from nullif(v.card_id, 0)`,
      { names: labels, ids: wanted }
    )

    const rows = Number(updated.rowCount ?? 0)

    const entries = await this.reapplyArchetypes(byName)

    // Rows whose slug names a catalog printing are re-linked by it, the stronger key.
    const cleared = await trx.rawQuery(
      `update deck_cards dc
       set card_id = c.id
       from cards c
       where c.main_set and c.melee_slug = dc.melee_slug and dc.melee_slug <> ''
         and not dc.manual
         and dc.card_id is distinct from c.id`
    )

    return { rows, entries, cleared: Number(cleared.rowCount ?? 0) }
  }

  // Paged in TypeScript rather than one SQL update, so the importer's rules
  // (`looksLikeCardName`, `namesArchetype`) are not written twice.
  private async reapplyArchetypes(byName: Map<string, { id: number; type: string }>) {
    const trx = transactionService.getTransaction()
    const PAGE = 2000
    let changed = 0
    let cursor = 0

    for (;;) {
      const page = await Entry.query({ client: trx })
        .where('id', '>', cursor)
        .orderBy('id', 'asc')
        .limit(PAGE)

      if (page.length === 0) break
      cursor = page[page.length - 1].id

      for (const entry of page) {
        const before = `${entry.leaderName}|${entry.baseName}|${entry.leaderCardId}|${entry.baseCardId}`

        if (
          entry.leaderName !== 'Unknown' &&
          (isUnnamedDeck(entry.leaderName) || !looksLikeCardName(entry.leaderName, LEADER_LIMIT))
        ) {
          entry.leaderName = 'Unknown'
        }
        if (entry.baseName !== 'Unknown' && !looksLikeCardName(entry.baseName, BASE_LIMIT)) {
          entry.baseName = 'Unknown'
        }

        const leader = byName.get(cardKey(entry.leaderName))
        const base = byName.get(cardKey(entry.baseName))

        if (entry.leaderName !== 'Unknown' && !namesArchetype(entry.deckState, leader?.type)) {
          entry.leaderName = 'Unknown'
        }
        if (entry.baseName !== 'Unknown' && !namesArchetype(entry.deckState, base?.type)) {
          entry.baseName = 'Unknown'
        }

        // No leader: the base is the tail of a title that was not naming cards.
        if (entry.leaderName === 'Unknown') entry.baseName = 'Unknown'

        entry.leaderCardId =
          entry.leaderName === 'Unknown'
            ? null
            : (byName.get(cardKey(entry.leaderName))?.id ?? null)
        entry.baseCardId =
          entry.baseName === 'Unknown' ? null : (byName.get(cardKey(entry.baseName))?.id ?? null)

        const after = `${entry.leaderName}|${entry.baseName}|${entry.leaderCardId}|${entry.baseCardId}`
        if (before === after) continue

        await entry.useTransaction(trx).save()
        changed += 1
      }
    }

    return changed
  }

  /**
   * Read-only drift check: rereads a random sample and compares it with the archive,
   * catching lists read wrongly after a page redesign, which no count reveals.
   * Random, not newest, so a drift that started months ago still shows.
   */
  async verifySample(options: {
    sample: number
    from?: IsoDate
    to?: IsoDate
    onProgress?: (done: number, total: number) => void
  }): Promise<VerifyReport> {
    const trx = transactionService.getTransaction()
    const size = Math.max(1, Math.trunc(options.sample))

    const rows = await trx.rawQuery(
      `select e.id, e.decklist_url as url, e.deck_state as state,
              e.leader_name as leader, e.base_name as base
       from entries e
       join tournaments t on t.id = e.tournament_id
       where coalesce(e.decklist_url, '') <> ''
         and e.deck_state in ('complete', 'invalid')
         and (nullif(:from, '')::date is null or t.date >= nullif(:from, '')::date)
         and (nullif(:to, '')::date is null or t.date <= nullif(:to, '')::date)
       order by random()
       limit :size`,
      { from: options.from ?? '', to: options.to ?? '', size }
    )

    const entries = new Map<string, StoredList>()
    const byId = new Map<number, StoredList>()
    for (const row of rows.rows as Record<string, unknown>[]) {
      const entry: StoredList = {
        id: Number(row.id),
        url: String(row.url),
        state: String(row.state),
        leader: String(row.leader),
        base: String(row.base),
        slots: [],
      }
      entries.set(entry.url, entry)
      byId.set(entry.id, entry)
    }

    if (byId.size === 0) return { checked: 0, agreed: 0, failed: 0, divergent: [] }

    const slots = await trx.rawQuery(
      `select entry_id, name, quantity, zone from deck_cards where entry_id in (${[...byId.keys()].join(', ')})`
    )
    for (const row of slots.rows as Record<string, unknown>[]) {
      byId.get(Number(row.entry_id))?.slots.push({
        name: String(row.name),
        quantity: Number(row.quantity),
        zone: String(row.zone),
      })
    }

    const divergent: VerifyReport['divergent'] = []
    let agreed = 0

    const { failed } = await streamDecklistPages(
      [...entries.keys()],
      (url, list) => {
        const entry = entries.get(url)
        if (!entry) return

        const notes = compareList(entry, list)
        if (notes.length === 0) agreed += 1
        else divergent.push({ entryId: entry.id, url: entry.url, notes })
      },
      options.onProgress
    )

    return { checked: entries.size, agreed, failed, divergent }
  }

  /**
   * Rewrites one entry's cards, archetype and state from a freshly read list, in
   * the caller's transaction so a stopped run leaves nothing half-applied.
   */
  async apply(entryId: number, list: DecklistData) {
    const trx = transactionService.getTransaction()
    const entry = await Entry.query({ client: trx }).where('id', entryId).firstOrFail()

    const slots = [
      ...list.mainDeck.map((card) => ({ ...card, zone: 'main' as const })),
      ...list.sideboard.map((card) => ({ ...card, zone: 'side' as const })),
    ]

    const cards = new CardManager()
    const [byName, bySlug] = await Promise.all([
      cards.resolveByName([
        list.leader,
        list.base,
        // The stored names too: they win in `settle` and still need a card.
        entry.leaderName,
        entry.baseName,
        ...slots.map((slot) => slot.name),
      ]),
      cards.resolveBySlug(
        [list.leaderSlug, list.baseSlug, ...slots.map((slot) => slot.slug ?? null)].filter(
          (slug): slug is string => !!slug
        )
      ),
    ])

    // The slug first: it identifies a printing where a name only describes one.
    const cardId = (name: string, slug?: string | null) =>
      (slug ? bySlug.get(slug)?.id : undefined) ?? byName.get(cardKey(name))?.id ?? null

    const card = (name: string, slug?: string | null) =>
      (slug ? bySlug.get(slug) : undefined) ?? byName.get(cardKey(name))

    const leaderCard = card(list.leader, list.leaderSlug)
    const baseCard = card(list.base, list.baseSlug)

    /*
     * The standings decide (built from the registered deck; the list title is free
     * text). The list fills in where they say `Unknown` or hold an old free-text
     * title that fails `looksLikeCardName`.
     */
    const settle = (
      stored: string,
      storedLimit: number,
      named: string,
      namedCard: Card | undefined
    ): { name: string; cardId: number | null } => {
      if (stored !== 'Unknown' && looksLikeCardName(stored, storedLimit)) {
        return { name: stored, cardId: card(stored)?.id ?? null }
      }

      // A rejected list naming a unit as its leader is not an archetype.
      if (named !== 'Unknown' && namesArchetype(list.state, namedCard?.type)) {
        return { name: named, cardId: namedCard?.id ?? null }
      }

      return { name: 'Unknown', cardId: null }
    }

    const leader = settle(entry.leaderName, LEADER_LIMIT, list.leader, leaderCard)
    entry.leaderName = leader.name
    entry.leaderCardId = leader.cardId

    const base = settle(entry.baseName, BASE_LIMIT, list.base, baseCard)
    entry.baseName = base.name
    entry.baseCardId = base.cardId
    // No leader: the base is the tail of a title that was not naming cards, and
    // kept it would count as an archetype (the meta drops only Unknown/Unknown).
    if (entry.leaderName === 'Unknown') {
      entry.baseName = 'Unknown'
      entry.baseCardId = null
    }

    entry.deckState = list.state
    await entry.useTransaction(trx).save()

    // Hand-resolved cards survive the rebuild, or every reread would undo them.
    const settled = new Map<string, number>()
    const byHand = await DeckCard.query({ client: trx })
      .where('entryId', entryId)
      .where('manual', true)
    for (const row of byHand) {
      if (row.cardId) settled.set(`${row.zone}|${row.name}`, row.cardId)
    }

    await DeckCard.query({ client: trx }).where('entryId', entryId).delete()

    // Merged, not appended, as on import: `deck_cards` is unique on (entry, zone, name).
    const bySlot = new Map<
      string,
      { name: string; quantity: number; zone: 'main' | 'side'; slug?: string | null }
    >()
    for (const slot of slots) {
      const key = `${slot.zone}|${slot.name}`
      const held = bySlot.get(key)
      if (held) {
        held.quantity += slot.quantity
        continue
      }
      bySlot.set(key, {
        name: slot.name,
        quantity: slot.quantity,
        zone: slot.zone,
        slug: slot.slug,
      })
    }

    if (bySlot.size > 0) {
      await DeckCard.createMany(
        [...bySlot.values()].map((slot) => {
          const answered = settled.get(`${slot.zone}|${slot.name}`) ?? null
          return {
            entryId,
            name: slot.name,
            quantity: slot.quantity,
            zone: slot.zone,
            cardId: answered ?? cardId(slot.name, slot.slug),
            meleeSlug: slot.slug ?? '',
            manual: answered !== null,
          }
        }),
        { client: trx }
      )
    }

    return list.state
  }
}
