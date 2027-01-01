import { args, BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'

/**
 * For whoever writes asking not to appear, as the privacy page says they can. The pages
 * already in the cache keep the name for a quarter of an hour, and a post of the Instagram
 * page that names them has to be removed by hand.
 */
export default class HidePlayer extends BaseCommand {
  static commandName = 'players:hide'
  static description = "Take a player's name and photo off the site, for good"

  static options: CommandOptions = { startApp: true }

  @args.string({ description: "The number in the address of the player's page" })
  declare id: string

  async run() {
    // Loaded here: ace reads every command before the application, and its models, start.
    const { hidePlayer } = await import('#managers/hidden_players')
    const { survivorOf } = await import('#managers/player_joins')
    const trx = await db.transaction()
    try {
      // The address may be the one they had before changing name.
      const player = await transactionService.runWithTrx(trx, async () =>
        hidePlayer(await survivorOf(Number(this.id)))
      )
      await trx.commit()
      this.logger.success(`Player ${player.id} is now "${player.name}".`)
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
