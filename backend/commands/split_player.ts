import { args, BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'

/**
 * For two people who were taken for one after a change of name. Run again it undoes the
 * join before that one, and what is undone here is never joined again.
 */
export default class SplitPlayer extends BaseCommand {
  static commandName = 'players:split'
  static description = 'Make two players again of the last two joined into one'

  static options: CommandOptions = { startApp: true }

  @args.string({ description: "The number in the address of the player's page" })
  declare id: string

  async run() {
    // Loaded here: ace reads every command before the application, and its models, start.
    const { splitPlayer } = await import('#managers/player_joins')
    const trx = await db.transaction()
    try {
      const { player, other } = await transactionService.runWithTrx(trx, () =>
        splitPlayer(Number(this.id))
      )
      await trx.commit()
      this.logger.success(
        `Player ${player.id} is "${player.name}" again, and ${other.id} is "${other.name}".`
      )
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
