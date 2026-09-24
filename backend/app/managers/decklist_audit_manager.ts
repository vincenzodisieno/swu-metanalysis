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

/**
 * What the page says now against what the archive holds.
 *
 * Leader and base are compared through `cardKey`, the same normalisation the
 * import resolves them with: a difference in spacing or case is not a difference
 * in the deck, and reporting it would bury the ones that are.
 */
function compareList(entry: StoredList, list: DecklistData): string[] {
  const notes: string[] = []

  if (list.state !== entry.state) {
    notes.push(`state: stored ${entry.state}, page says ${list.state}`)
  }

  // A list the page no longer serves says nothing about the archive; see the
  // empty pages in decklists:reread.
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
  /** Entries whose archetype is neither leader nor base we could name. */
  unknownArchetype: number
  /** Card rows written under a name the catalog does not hold. */
  unresolvedCards: number
}

/**
 * How much of the archive is actually a decklist.
 *
 * Its own manager rather than a corner of the coverage report, because it
 * answers a different question. Coverage tells a reader what the numbers on the
 * page in front of them rest on; this tells whoever maintains the archive where
 * the holes are, which set they are in, and whether rereading changed anything.
 *
 * Split by set for one reason: it is the only way to see whether a problem is
 * permanent or started somewhere. A tenth of one set's lists unread and none of
 * the others is a scrape that broke on a page redesign; a tenth of every set is
 * how melee has always been.
 */
export default class DecklistAuditManager {
  async census(options: { from?: IsoDate; to?: IsoDate; format?: string } = {}) {
    const trx = transactionService.getTransaction()

    /*
     * Bound as empty strings and turned back into nulls inside the statement:
     * the driver's binding type has no null, and Postgres does not promise to
     * skip the far side of an `or` - so an empty string reaching a `::date`
     * cast failed the whole query rather than being the missing bound it stands
     * for. Same reasoning as WindowManager.
     */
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

  /**
   * The entries whose list is worth fetching again.
   *
   * Only the ones that published a link: without one there is nothing to
   * reread, and asking melee for a page that does not exist is the slowest way
   * to learn what we already know.
   */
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
   * Applies today's rules to what is already stored, without asking melee.
   *
   * The rules of C9 are rules about the data, not about the reading: a title
   * too long to be a card name is not one whether we learn it while scraping or
   * a year later, and a name resolves to a printing by the same table either
   * way. Rereading sixty thousand lists to apply them would be an hour of
   * somebody else's bandwidth for something a query can do.
   *
   * What it cannot do is discover anything new - no verdict from melee, no
   * counts to compare against. It re-resolves, it applies the limits, and it
   * makes the archetype consistent. For the rest there is the reread.
   *
   * Names are resolved once for the whole archive rather than per row: there
   * are a few thousand distinct ones behind a million and a half rows.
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
     * One statement for every name, not one statement per name.
     *
     * `deck_cards` has no index on `name` alone - the unique one is on (entry,
     * zone, name), which cannot serve a lookup by name - so a few thousand
     * separate updates meant a few thousand sequential scans of a million and a
     * half rows. Handed over as two arrays and zipped by `unnest`, it is one
     * pass.
     *
     * Only the rows whose slug identifies nothing. A real slug is melee saying
     * which printing it is, and no name is going to improve on that. An
     * `unknown-card-` one is melee saying the opposite - that it could not place
     * what the player typed - and those rows were being skipped along with the
     * rest, so a French name melee did not recognise could never be resolved by
     * any later rule. `not manual` leaves alone what somebody answered for this
     * one list, which no rule is going to reach either.
     */
    /*
     * Zero stands for "no card": the driver's binding type has no null inside an
     * array, and an id is never zero, so `nullif` puts it back on the way in.
     * Same shape of workaround as the date bounds in WindowManager.
     */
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

    /*
     * The rows whose slug still names a printing the catalog holds - re-linked
     * from the slug, which is the stronger key and the reason it is stored.
     */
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

  /**
   * The archetype of every entry, re-read under the limits and re-resolved.
   *
   * In pages rather than in one statement, because each row needs the same
   * decision the importer makes - and that decision is written once, in
   * `looksLikeCardName` and `namesArchetype`, rather than a second time in SQL.
   */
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

        // An archetype is the pair: with no leader, what is left in the base is
        // the tail of a string that was not naming cards.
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
   * One entry, rewritten from a list that has just been read.
   *
   * Cards, archetype and state together, because they are one answer: a list
   * that came back invalid loses its cards and keeps its names, and one that
   * came back short keeps everything and says so. Written inside the caller's
   * transaction, so a run that stops halfway leaves nothing half-applied.
   *
   * The leader and the base are only overwritten where the list names them.
   * Where it does not, whatever the standings said stays: it is the same
   * fallback the import uses, and this must not undo it.
   */
  /**
   * A sample of stored lists, read again and compared with what melee serves
   * now.
   *
   * Everything else about a decklist is checked by counting: a name that
   * resolves to nothing shows up on the unresolved page, a list read short is
   * marked partial. What no count catches is a list read *wrongly* - the page
   * changes shape, a selector matches something else, and the archive fills with
   * decks that are plausible and untrue.
   *
   * Writes nothing. What it finds is repaired by rereading the window that
   * drifted, once somebody has looked at it.
   *
   * The sample is random rather than the newest lists: the newest are the only
   * ones anybody opens, so checking those would never catch a drift that started
   * months ago.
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
      /* Empty string for "no bound": the driver's binding type has no null in
         it, the same workaround the bulk update above uses for ids. */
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
        // The standings' own spelling too: it is the one that wins below, and
        // it still has to reach a card for the entry to carry a printing.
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
     * The standings decide, the list only fills what they left empty.
     *
     * Both name the same deck, and when they disagree the standings are the
     * better witness: melee builds that column from the deck the player
     * registered, while the decklist page carries a title the player typed
     * themselves. The list is still the fallback, and it is a real one - the
     * standings say `Unknown` for every event whose leader column was never
     * published, and they carry the old free-text titles, one of which is nine
     * hundred characters of card list.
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

      // Nothing usable stored. The list answers if it named something the
      // catalog agrees is the right kind of card for the slot - a rejected list
      // naming a unit as its leader is not an archetype. See namesArchetype.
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
    /*
     * An archetype is the pair. With no leader, whatever is left in the base is
     * the tail of a string that was not naming cards - "47, Exclamation:", from
     * the same title that put nine hundred characters in the leader. It is
     * short enough and clean enough to pass any test written for names, and it
     * would count as an archetype of its own: the meta queries only drop an
     * entry when *both* halves are unknown.
     */
    if (entry.leaderName === 'Unknown') {
      entry.baseName = 'Unknown'
      entry.baseCardId = null
    }

    entry.deckState = list.state
    await entry.useTransaction(trx).save()

    /*
     * What somebody answered by hand for this list, kept across the rebuild.
     * The rows go and come back, so an answer that lives on the row would be
     * lost every reread - and the reread would silently undo the work the
     * unresolved page exists for.
     */
    const settled = new Map<string, number>()
    const byHand = await DeckCard.query({ client: trx })
      .where('entryId', entryId)
      .where('manual', true)
    for (const row of byHand) {
      if (row.cardId) settled.set(`${row.zone}|${row.name}`, row.cardId)
    }

    await DeckCard.query({ client: trx }).where('entryId', entryId).delete()

    /*
     * Merged by slot, not appended: a decklist occasionally names the same card
     * twice in one zone - two lines of "2 Vader" instead of one of four - and
     * `deck_cards` is unique on (entry, zone, name). Same rule the import
     * applies, for the same reason.
     */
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
