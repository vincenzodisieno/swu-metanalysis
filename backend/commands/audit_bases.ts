import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import { COMMON_BASE_SUFFIX, SET_IN_ORDER } from '#constants/star_wars'

type BaseRow = {
  set: string
  aspect: string | null
  hp: number | null
  /** Commons that carry rules text, which a plain base never does. */
  withText: number
  names: string[]
}

/**
 * Whether each set's common bases still behave the way the archetype rule
 * assumes, and which ones need a rule of their own.
 *
 * `baseArchetype` reads every common base as its aspect, so the two a set
 * prints per aspect collapse into one archetype - unless the set prints
 * variants of the plain base, in which case they must not collapse with the
 * ones that came before. That is what `COMMON_BASE_SUFFIX` declares for
 * Legends of the Force and A Lawless Time, and it was worked out by reading the
 * cards.
 *
 * The cards say it in a field, though: the plain bases hold 30 hit points and
 * every variant so far holds something else - 28 in LOF, 27 in LAW. So a set
 * whose commons deviate is a set whose commons are variants, and that is a
 * question this command can ask of the catalog instead of a person having to
 * remember.
 *
 * Run it after a set is imported. A wrong rule here is not a visible error: it
 * silently merges two archetypes, or splits one, in every table on the site.
 */
export default class AuditBases extends BaseCommand {
  static commandName = 'cards:bases'
  static description = "Check that each set's common bases match the archetype rule"

  static options: CommandOptions = { startApp: true }

  async run() {
    const trx = await db.transaction()

    try {
      const result = await transactionService.runWithTrx(trx, () =>
        trx.rawQuery(
          `select set, aspects->>0 as aspect, min(hp) as hp_min, max(hp) as hp_max,
                  count(*) filter (where coalesce(text, '') <> '')::int as with_text,
                  array_agg(name order by name) as names
           from cards
           where type = 'Base' and rarity = 'Common' and main_set
           group by set, aspects->>0
           order by set, aspects->>0`
        )
      )

      const rows: BaseRow[] = (result.rows as Record<string, unknown>[]).map((row) => ({
        set: String(row.set),
        aspect: row.aspect === null ? null : String(row.aspect),
        hp: row.hp_min === row.hp_max ? Number(row.hp_min) : null,
        withText: Number(row.with_text ?? 0),
        names: (row.names as string[]) ?? [],
      }))

      if (rows.length === 0) {
        this.logger.info('No common bases in the catalog. Has the card import run?')
        await trx.rollback()
        return
      }

      /*
       * The plain base's hit points, read off the catalog rather than written
       * here: whichever value most sets agree on is the standard, and a set that
       * disagrees is the one worth looking at. Hard-coding 30 would need editing
       * the day the publisher moves it.
       */
      const tally = new Map<number, number>()
      for (const row of rows) {
        if (row.hp === null) continue
        tally.set(row.hp, (tally.get(row.hp) ?? 0) + 1)
      }
      const standard = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

      this.logger.info(`Plain common bases hold ${standard} hit points, in most sets.`)

      const bySet = new Map<string, BaseRow[]>()
      for (const row of rows) {
        bySet.set(row.set, [...(bySet.get(row.set) ?? []), row])
      }

      const table = this.ui.table()
      table.head(['set', 'aspects', 'bases each', 'hp', 'rule', 'verdict'])

      const wrong: string[] = []

      for (const [set, group] of bySet) {
        const counts = [...new Set(group.map((row) => row.names.length))]
        const hps = [...new Set(group.map((row) => row.hp))]
        const rule = COMMON_BASE_SUFFIX[set]
        const hp = hps.length === 1 ? hps[0] : null
        const aspectless = group.filter((row) => row.aspect === null)

        /*
         * What makes a set need a rule is that its commons are not plain, and
         * `hit points plus rules text` is what "not plain" means. How many it
         * prints per aspect is not evidence of anything: Homeworlds prints four,
         * all thirty hit points and all blank, which is four ways to say
         * Vigilance and one archetype - exactly what the rule already does.
         */
        const withText = group.reduce((sum, row) => sum + row.withText, 0)
        const total = group.reduce((sum, row) => sum + row.names.length, 0)

        const notes: string[] = []
        if (hp === null) notes.push('hit points differ inside the set')
        else if (hp !== standard && !rule)
          notes.push(`hp ${hp}, not ${standard}, and no rule: add one`)
        else if (hp === standard && rule)
          notes.push(`rule "${rule.trim()}" but the hp are standard`)
        if (withText > 0 && withText < total)
          notes.push(`${withText} of ${total} carry rules text: two kinds in one set`)
        if (aspectless.length > 0) notes.push(`${aspectless.length} with no aspect`)

        if (notes.length > 0) wrong.push(`${set}: ${notes.join('; ')}`)

        /* Said, never failed: a set is free to print as many plain bases per
           aspect as it likes, and Homeworlds does. */
        const shape = counts.length === 1 && counts[0] === 2 ? '' : `${counts.join('/')} per aspect`

        table.row([
          set,
          String(group.filter((row) => row.aspect !== null).length),
          counts.join('/'),
          hps.map((value) => (value === null ? '?' : String(value))).join('/'),
          rule ? `"${rule.trim()}"` : '-',
          notes.length === 0 ? (shape ? `ok · ${shape}` : 'ok') : notes.join('; '),
        ])
      }

      table.render()

      const missing = SET_IN_ORDER.filter((set) => !bySet.has(set))
      if (missing.length > 0) {
        this.logger.warning(
          `No common bases imported for ${missing.join(', ')} - either the set has none, or its cards are not in yet.`
        )
      }

      await trx.rollback()

      if (wrong.length === 0) {
        this.logger.success('Every set matches the rule.')
        return
      }

      this.logger.error('Sets that need a decision:')
      for (const line of wrong) this.logger.error(`  ${line}`)
      this.logger.info(
        'A set whose common bases are variants of the plain one needs an entry in ' +
          'COMMON_BASE_SUFFIX, or its decks merge with the archetypes of every set before it.'
      )
      this.exitCode = 1
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
