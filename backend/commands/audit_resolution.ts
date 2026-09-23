import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import CardManager, { type ResolutionRoute } from '#managers/card_manager'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'

/**
 * How every name in the archive resolves, and what holds it up.
 *
 * The question this answers is not "how many names resolve" - the coverage
 * report has said that for a while - but *why* each one does: because the
 * catalog spells it the same way, because another language carries that
 * spelling, or because somebody wrote an alias by hand. The last is the only
 * one that does not scale, and it is the only one nobody could measure.
 *
 * Run with `--no-aliases` it answers the same question with the hand-written
 * ones left out, which is what the archive would look like if nobody had ever
 * written any. Nothing is deleted to find that out.
 */
export default class AuditResolution extends BaseCommand {
  static commandName = 'cards:resolution'
  static description = 'Report how every card name in the archive resolves, and what holds it up'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({
    description: 'Leave the hand-written aliases out, to see what they are holding up',
    default: true,
  })
  declare aliases: boolean

  @flags.number({ description: 'How many unresolved names to list', default: 25 })
  declare list: number

  async run() {
    const trx = await db.transaction()

    try {
      await transactionService.runWithTrx(trx, () => this.report())
    } finally {
      // Nothing here writes; the transaction is only how the managers reach a
      // connection outside a request.
      await trx.rollback()
    }
  }

  private async report() {
    const names = await this.namesInArchive()
    this.logger.info(`${names.length} distinct names across decklists, leaders and bases`)

    const cards = new CardManager()
    const withAliases = await cards.resolveNames(names.map((row) => row.name))
    const withoutAliases = this.aliases
      ? withAliases
      : await cards.resolveNames(
          names.map((row) => row.name),
          { aliases: false }
        )

    this.table('With every alias', names, withAliases.routes)

    if (!this.aliases) {
      this.logger.info('')
      this.table('With no alias at all', names, withoutAliases.routes)
    }

    if (!this.aliases) await this.aliasVerdict(withoutAliases.routes)

    const unresolved = names.filter((row) => !withAliases.routes.has(cardKey(row.name)))
    if (unresolved.length === 0) {
      this.logger.info('')
      this.logger.info('Every name in the archive resolves.')
      return
    }

    this.logger.info('')
    this.logger.info(`${unresolved.length} names resolve to nothing. The most played:`)
    for (const row of unresolved.slice(0, this.list)) {
      this.logger.info(`  ${String(row.rows).padStart(6)}×  ${row.name}`)
    }
  }

  /**
   * What each hand-written alias is actually doing, now that the rest exists.
   *
   * Three verdicts, and only one of them is work worth keeping:
   *
   * `redundant`  the automatic passes reach the same card without it. Written
   *              before the translations did, or duplicating them.
   * `a guess`    the key carries no more words than the card's name, and that
   *              name is shared by several cards. "millenium falcon" is a real
   *              one, pointing at Piece of Junk - and the archive holds five
   *              Millennium Falcons, all legal at once. Whichever a list meant,
   *              this answers the same one every time.
   * `needed`     nothing else reaches the card, and the key says enough to
   *              identify it.
   */
  private async aliasVerdict(withoutAliases: Map<string, ResolutionRoute>) {
    const trx = transactionService.getTransaction()

    const rows = await trx.rawQuery(
      `select a.key,
              c.name,
              coalesce(c.subtitle, '') as subtitle,
              c.name_key as "nameKey",
              (
                select count(distinct key) from cards
                where main_set and name_key = c.name_key
              )::int as omonyms
       from card_name_aliases a
       join cards c on c.id = a.card_id
       order by a.key`
    )

    const verdicts = new Map<string, { alias: string; card: string }[]>()
    for (const row of rows.rows as Record<string, unknown>[]) {
      const key = String(row.key)
      const words = (value: string) => value.split(/\s+/).filter(Boolean).length

      /*
       * "Carries a subtitle" is counted in words rather than matched, because
       * the subtitle is often in another language: `devastator a caccia della
       * ribellione` says which Devastator without sharing a word with "Hunting
       * the Rebellion".
       */
      const identifies = words(key) > words(String(row.nameKey))
      const verdict = withoutAliases.has(key)
        ? 'redundant — the automatic passes already reach it'
        : Number(row.omonyms) > 1 && !identifies
          ? 'a guess — the name is shared, and the key says no more than the name'
          : 'needed — nothing else reaches this card'

      const held = verdicts.get(verdict) ?? []
      held.push({
        alias: key,
        card: `${row.name}${row.subtitle ? ` | ${row.subtitle}` : ''}`,
      })
      verdicts.set(verdict, held)
    }

    this.logger.info('')
    this.logger.info('What the hand-written aliases are doing')
    const table = this.ui.table()
    table.head(['verdict', 'aliases'])
    for (const [verdict, held] of verdicts) table.row([verdict, String(held.length)])
    table.render()

    for (const [verdict, held] of verdicts) {
      if (!verdict.startsWith('a guess')) continue
      this.logger.info('')
      this.logger.info('The guesses, which cannot be right every time:')
      for (const one of held) this.logger.info(`  ${one.alias}  →  ${one.card}`)
    }
  }

  /**
   * One row per name and how often it is written, weighted by use.
   *
   * A name on one decklist and a name on four thousand are the same line in a
   * count of names and nothing alike in what they cost, so both numbers travel
   * together.
   */
  private async namesInArchive() {
    const trx = transactionService.getTransaction()

    const result = await trx.rawQuery(
      `select name, sum(rows)::int as rows
       from (
         select name, count(*) as rows from deck_cards group by name
         union all
         select leader_name as name, count(*) from entries
         where leader_name <> 'Unknown' group by leader_name
         union all
         select base_name as name, count(*) from entries
         where base_name <> 'Unknown' group by base_name
       ) all_names
       group by name
       order by 2 desc`
    )

    return (result.rows as Record<string, unknown>[]).map((row) => ({
      name: String(row.name),
      rows: Number(row.rows ?? 0),
    }))
  }

  private table(
    title: string,
    names: { name: string; rows: number }[],
    routes: Map<string, ResolutionRoute>
  ) {
    const labels: Record<ResolutionRoute | 'unresolved', string> = {
      'exact': 'the catalog spells it the same way',
      'name': 'the name alone, where it reaches one card',
      'translated': 'another language, name and subtitle',
      'translated-name': 'another language, the name alone',
      'alias': 'written by hand',
      'unresolved': 'nothing answers',
    }

    const counted = new Map<string, { names: number; rows: number }>()
    for (const row of names) {
      const route = routes.get(cardKey(row.name)) ?? 'unresolved'
      const held = counted.get(route) ?? { names: 0, rows: 0 }
      held.names += 1
      held.rows += row.rows
      counted.set(route, held)
    }

    const totalRows = names.reduce((sum, row) => sum + row.rows, 0)

    this.logger.info(title)
    const table = this.ui.table()
    table.head(['how it resolves', 'names', 'uses', 'share of uses'])

    for (const route of Object.keys(labels) as (ResolutionRoute | 'unresolved')[]) {
      const held = counted.get(route)
      if (!held) continue
      table.row([
        labels[route],
        String(held.names),
        String(held.rows),
        totalRows > 0 ? `${((held.rows / totalRows) * 100).toFixed(2)}%` : '—',
      ])
    }

    table.render()
  }
}
