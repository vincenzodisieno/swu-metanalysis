import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import { streamDecklistPages } from '#managers/scraper_manager'
import { cardKey } from '#constants/cards'
import { isIsoDate } from '#constants/weeks'
import type { CardData, DecklistData } from '#constants/matches'

type StoredEntry = {
  id: number
  url: string
  state: string
  leader: string
  base: string
  slots: { name: string; quantity: number; zone: string }[]
}

/**
 * Reads a sample of stored lists from melee again and says where the archive
 * disagrees with the page.
 *
 * Everything else about a decklist is checked by counting: a name that resolves
 * to nothing shows up on the unresolved page, a list read short is marked
 * partial. What no count catches is a list read *wrongly* - the page changes
 * shape, a selector matches something else, and the archive fills with decks
 * that are plausible and untrue. It shows up as a card nobody plays, or an
 * archetype that was never built, and by then nobody connects it to an import.
 *
 * This writes nothing. It is a question, not a repair: what it finds is fixed by
 * `decklists:reread` over the window that drifted, once somebody has looked.
 */
export default class VerifyDecklists extends BaseCommand {
  static commandName = 'decklists:verify'
  static description = 'Read a sample of stored lists again and report where they disagree'

  static options: CommandOptions = { startApp: true }

  @flags.number({ description: 'How many lists to check', default: 40 })
  declare sample: number

  @flags.string({ description: 'First tournament day to sample from, as YYYY-MM-DD' })
  declare from?: string

  @flags.string({ description: 'Last tournament day to sample from, as YYYY-MM-DD' })
  declare to?: string

  async run() {
    for (const [name, value] of [
      ['from', this.from],
      ['to', this.to],
    ] as const) {
      if (value && !isIsoDate(value)) {
        this.logger.error(`--${name} must be a day as YYYY-MM-DD, got "${value}"`)
        return
      }
    }

    const wanted = await this.sampleEntries()
    if (wanted.length === 0) {
      this.logger.info('No list to check in that window.')
      return
    }

    this.logger.info(`Checking ${wanted.length} lists against melee…`)

    const byUrl = new Map(wanted.map((entry) => [entry.url, entry]))
    const divergent: { entry: StoredEntry; notes: string[] }[] = []
    let agreed = 0

    const { failed } = await streamDecklistPages([...byUrl.keys()], (url, list) => {
      const entry = byUrl.get(url)
      if (!entry) return

      const notes = this.compare(entry, list)
      if (notes.length === 0) agreed += 1
      else divergent.push({ entry, notes })
    })

    for (const { entry, notes } of divergent) {
      this.logger.warning(`entry ${entry.id} — ${entry.url}`)
      for (const note of notes) this.logger.warning(`    ${note}`)
    }

    this.logger.info('')
    this.logger.info(
      `${agreed} agree, ${divergent.length} disagree` +
        (failed > 0 ? `, ${failed} could not be fetched` : '')
    )

    if (divergent.length > 0) {
      this.logger.error(
        'Reread the window those entries fall in, then run this again: a page that ' +
          'now reads differently means every list imported since reads differently too.'
      )
      this.exitCode = 1
    }
  }

  /**
   * What the page says now against what the archive holds.
   *
   * The leader and the base are compared through `cardKey`, which is the same
   * normalisation the import resolves them with: a difference in spacing or
   * case is not a difference in the deck, and reporting it would bury the ones
   * that are.
   */
  private compare(entry: StoredEntry, list: DecklistData): string[] {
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
        (zone === 'main' ? list.mainDeck : list.sideboard).map((card: CardData) => [
          card.name,
          card.quantity,
        ])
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

  /**
   * A random sample rather than the newest lists.
   *
   * The newest are the ones a change would break first, but they are also the
   * only ones anybody looks at, so checking them would never catch a drift that
   * started months ago and was never noticed.
   */
  private async sampleEntries(): Promise<StoredEntry[]> {
    const size = Math.max(1, Math.trunc(this.sample))
    const rows = await db.rawQuery(
      `select e.id, e.decklist_url as url, e.deck_state as state,
              e.leader_name as leader, e.base_name as base
       from entries e
       join tournaments t on t.id = e.tournament_id
       where coalesce(e.decklist_url, '') <> ''
         and e.deck_state in ('complete', 'invalid')
         and (:from::date is null or t.date >= :from::date)
         and (:to::date is null or t.date <= :to::date)
       order by random()
       limit :size`,
      { from: this.from ?? null, to: this.to ?? null, size }
    )

    const entries: StoredEntry[] = (rows.rows as Record<string, unknown>[]).map((row) => ({
      id: Number(row.id),
      url: String(row.url),
      state: String(row.state),
      leader: String(row.leader),
      base: String(row.base),
      slots: [],
    }))

    if (entries.length === 0) return entries

    const slots = await db.rawQuery(
      `select entry_id, name, quantity, zone from deck_cards where entry_id in (${entries
        .map((entry) => entry.id)
        .join(', ')})`
    )

    const byEntry = new Map(entries.map((entry) => [entry.id, entry]))
    for (const row of slots.rows as Record<string, unknown>[]) {
      byEntry.get(Number(row.entry_id))?.slots.push({
        name: String(row.name),
        quantity: Number(row.quantity),
        zone: String(row.zone),
      })
    }

    return entries
  }
}
