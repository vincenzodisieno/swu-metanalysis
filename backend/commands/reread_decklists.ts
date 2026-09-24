import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import DecklistAuditManager, { type DecklistCensusRow } from '#managers/decklist_audit_manager'
import { streamDecklistPages } from '#managers/scraper_manager'
import transactionService from '#services/transaction_service'
import { isIsoDate } from '#constants/weeks'

/**
 * Reads every published decklist again, and says what the archive holds.
 *
 * Its own command rather than a reimport: the tournaments, the rounds, the
 * matches and the players are right, and rebuilding them to fix the lists would
 * be a great deal of work to change nothing. Only entries that published a link
 * are touched, and only their cards, archetype and state.
 *
 * It prints the census before and after, per set. That is half of what the
 * command is for - a count of what is there is worth having on its own, which
 * is why `--census` stops after printing it.
 *
 * Run it in windows. Melee is asked once per list, and a run that covers a year
 * is tens of thousands of requests; `--from` and `--to` are how it is split, and
 * a window that stops halfway can simply be run again.
 */
export default class RereadDecklists extends BaseCommand {
  static commandName = 'decklists:reread'
  static description = 'Read published decklists again and report what the archive holds'

  static options: CommandOptions = { startApp: true }

  @flags.string({ description: 'First tournament day to cover, as YYYY-MM-DD' })
  declare from?: string

  @flags.string({ description: 'Last tournament day to cover, as YYYY-MM-DD' })
  declare to?: string

  @flags.string({ description: 'Only this format' })
  declare format?: string

  @flags.boolean({ description: 'Print the census and change nothing' })
  declare census: boolean

  @flags.boolean({
    description: "Apply today's rules to what is already stored, without asking melee",
  })
  declare offline: boolean

  @flags.number({ description: 'Stop after this many lists, for a first look' })
  declare limit?: number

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

    const scope = { from: this.from, to: this.to, format: this.format }
    const audit = new DecklistAuditManager()

    const before = await this.inTransaction(() => audit.census(scope))
    this.logger.info('Before:')
    this.table(before)

    if (this.census === true) return

    if (this.offline === true) {
      /*
       * The rules are about the data, not about the reading: a title too long
       * to be a card name is not one whether we learn it now or a year later.
       * What this cannot do is discover anything new - no verdict from melee,
       * no counts to compare against. For that there is the reread.
       */
      this.logger.info("Applying today's rules to what is already stored…")
      const applied = await this.inTransaction(() => audit.reapply())
      this.logger.info(
        `${applied.rows} card rows re-resolved by name, ${applied.cleared} re-linked from the ` +
          `printing melee named, ${applied.entries} archetypes rewritten`
      )

      this.logger.info('After:')
      this.table(await this.inTransaction(() => audit.census(scope)))
      return
    }

    const targets = await this.inTransaction(() => audit.rereadable(scope))
    const wanted = this.limit ? targets.slice(0, this.limit) : targets
    if (wanted.length === 0) {
      this.logger.info('No published list in that window.')
      return
    }

    this.logger.info(`Rereading ${wanted.length} lists…`)

    /*
     * One list at a time, written the moment it is read.
     *
     * Collecting them first and writing afterwards is what a first version did,
     * and it died on the real archive: the API's container gives node a 432MB
     * heap, and eleven thousand parsed decklists do not fit in it - the run
     * aborted at fourteen hundred with the heap exhausted, having written
     * nothing. Nothing here needs two lists at once.
     */
    const entriesByUrl = new Map<string, typeof wanted>()
    for (const entry of wanted) {
      const held = entriesByUrl.get(entry.url)
      if (held) held.push(entry)
      else entriesByUrl.set(entry.url, [entry])
    }

    const counted = new Map<string, number>()
    let written = 0
    let empty = 0

    const { failed } = await streamDecklistPages(
      [...entriesByUrl.keys()],
      async (url, list) => {
        /*
         * A page that yielded nothing is a read that failed, not a list that is
         * empty. Melee throttles a run this size, and answering with an empty
         * page is how it does it: written down, that turns a complete list into
         * an absent one and deletes the cards we already had. Thirty-five lists
         * in one window of a test run. Left alone, they are read again next
         * time - which is what `unread` in the census is for.
         */
        if (list.state === 'absent' && list.mainDeck.length === 0 && list.sideboard.length === 0) {
          empty += 1
          return
        }

        /*
         * One transaction per entry, so a run that stops in the middle leaves
         * every list it did reach applied whole, and the next run starts from a
         * consistent archive rather than a half-written one.
         */
        for (const entry of entriesByUrl.get(url) ?? []) {
          await this.inTransaction(() => audit.apply(entry.id, list))
          counted.set(list.state, (counted.get(list.state) ?? 0) + 1)
          written += 1
        }
      },
      (done, total) => {
        // Every hundred: one line per list would bury the census under
        // thousands of them.
        if (done % 100 === 0 || done === total) this.logger.info(`  ${done}/${total}`)
      }
    )

    this.logger.info(
      `Rewritten ${written} lists` +
        (failed > 0 ? `, ${failed} could not be fetched` : '') +
        (empty > 0 ? `, ${empty} came back empty and were left as they were` : '') +
        ` — ${[...counted].map(([state, count]) => `${state} ${count}`).join(', ')}`
    )

    const after = await this.inTransaction(() => audit.census(scope))
    this.logger.info('After:')
    this.table(after)
  }

  /** The census as a table, which is how it is meant to be read. */
  private table(rows: DecklistCensusRow[]) {
    if (rows.length === 0) {
      this.logger.info('  nothing in that window')
      return
    }

    const table = this.ui.table()
    table.head([
      'set',
      'entries',
      'complete',
      'partial',
      'invalid',
      'unread',
      'unpublished',
      'no archetype',
      'unresolved cards',
    ])

    const total = rows.reduce(
      (sum, row) => ({
        set: 'all',
        entries: sum.entries + row.entries,
        complete: sum.complete + row.complete,
        partial: sum.partial + row.partial,
        invalid: sum.invalid + row.invalid,
        unread: sum.unread + row.unread,
        unpublished: sum.unpublished + row.unpublished,
        unknownArchetype: sum.unknownArchetype + row.unknownArchetype,
        unresolvedCards: sum.unresolvedCards + row.unresolvedCards,
      }),
      {
        set: 'all',
        entries: 0,
        complete: 0,
        partial: 0,
        invalid: 0,
        unread: 0,
        unpublished: 0,
        unknownArchetype: 0,
        unresolvedCards: 0,
      }
    )

    for (const row of [...rows, total]) {
      table.row([
        row.set,
        String(row.entries),
        `${row.complete} (${share(row.complete, row.entries)})`,
        String(row.partial),
        String(row.invalid),
        String(row.unread),
        String(row.unpublished),
        String(row.unknownArchetype),
        String(row.unresolvedCards),
      ])
    }

    table.render()
  }

  /** A command runs outside a request, so nothing has opened one. */
  private async inTransaction<T>(work: () => Promise<T>): Promise<T> {
    const trx = await db.transaction()
    try {
      const result = await transactionService.runWithTrx(trx, work)
      await trx.commit()
      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}

const share = (part: number, whole: number) =>
  whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—'
