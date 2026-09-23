import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import CardManager, { type AliasVerdict } from '#managers/card_manager'
import transactionService from '#services/transaction_service'

/**
 * What the hand-written aliases are doing, and a way to take them away.
 *
 * Prints the verdict on each one and changes nothing unless asked. Removing an
 * alias is not a loss: the name goes back to the unresolved page, where a person
 * decides again - which is the right shape for a guess, whose answer depends on
 * which list wrote the name.
 *
 * `--prune` takes the ones that are not earning their place: redundant, because
 * the automatic passes already reach the card, and guesses, which cannot be
 * right every time. `--all` takes every one, which is how you find out what the
 * archive resolves on rules alone.
 */
export default class PruneAliases extends BaseCommand {
  static commandName = 'cards:aliases'
  static description = 'Show what each hand-written card alias is doing, and optionally remove them'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: 'Remove the redundant ones and the guesses' })
  declare prune: boolean

  @flags.boolean({ description: 'Remove every alias, needed ones included' })
  declare all: boolean

  @flags.boolean({ description: 'List every alias, not only the ones being removed' })
  declare list: boolean

  async run() {
    const trx = await db.transaction()

    try {
      const verdicts = await transactionService.runWithTrx(trx, () =>
        new CardManager().aliasVerdicts()
      )

      if (verdicts.length === 0) {
        this.logger.info('No aliases.')
        await trx.rollback()
        return
      }

      this.summary(verdicts)

      const doomed =
        this.all === true ? verdicts : this.prune === true ? this.notEarning(verdicts) : []

      if (doomed.length === 0) {
        this.logger.info('')
        this.logger.info('Nothing removed. Pass --prune or --all to change that.')
        if (this.list === true) this.detail('Every alias', verdicts)
        else this.detail('Not earning their place', this.notEarning(verdicts))
        await trx.rollback()
        return
      }

      this.detail('About to remove', doomed)

      const removed = await transactionService.runWithTrx(trx, () =>
        new CardManager().removeAliases(doomed.map((one) => one.id))
      )
      await trx.commit()

      this.logger.info('')
      this.logger.success(`Removed ${removed} aliases.`)
      this.logger.info(
        'Whatever they were answering is now unresolved again, and shows up on the ' +
          'unresolved cards page for somebody to decide.'
      )
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  private notEarning(verdicts: AliasVerdict[]) {
    return verdicts.filter((one) => one.verdict !== 'needed')
  }

  private summary(verdicts: AliasVerdict[]) {
    const labels: Record<AliasVerdict['verdict'], string> = {
      needed: 'needed — nothing else reaches this card',
      redundant: 'redundant — the automatic passes already reach it',
      guess: 'a guess — the name is shared, and the key says no more than the name',
    }

    const counted = new Map<AliasVerdict['verdict'], number>()
    for (const one of verdicts) counted.set(one.verdict, (counted.get(one.verdict) ?? 0) + 1)

    this.logger.info(`${verdicts.length} hand-written aliases`)
    const table = this.ui.table()
    table.head(['verdict', 'aliases'])
    for (const verdict of ['needed', 'redundant', 'guess'] as const) {
      const count = counted.get(verdict)
      if (count) table.row([labels[verdict], String(count)])
    }
    table.render()
  }

  private detail(title: string, verdicts: AliasVerdict[]) {
    if (verdicts.length === 0) return

    this.logger.info('')
    this.logger.info(`${title} (${verdicts.length}):`)
    for (const one of verdicts) {
      const card = one.card
        ? `${one.card.name}${one.card.subtitle ? ` | ${one.card.subtitle}` : ''} (${one.card.set})`
        : 'no card'
      this.logger.info(`  ${one.verdict.padEnd(9)} ${one.key}  →  ${card}`)
    }
  }
}
