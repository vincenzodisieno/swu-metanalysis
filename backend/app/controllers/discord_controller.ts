import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import DiscordBotManager from '#managers/discord_bot_manager'
import { isSignedByDiscord } from '#services/discord_signature'
import { completeDiscordReply } from '#services/discord_service'
import transactionService from '#services/transaction_service'
import { INTERACTION, INTERACTION_REPLY, type DiscordInteraction } from '#constants/discord'
import type { HttpContext } from '@adonisjs/core/http'

/** Where Discord sends the commands typed in a chat. */
export default class DiscordController {
  async interactions({ request, response }: HttpContext) {
    const publicKey = env.get('DISCORD_PUBLIC_KEY')
    if (!publicKey) return response.notFound()

    const signed = {
      signature: request.header('x-signature-ed25519') ?? '',
      timestamp: request.header('x-signature-timestamp') ?? '',
      body: request.raw() ?? '',
    }
    if (!isSignedByDiscord(publicKey, signed)) return response.unauthorized()

    const interaction = request.body() as DiscordInteraction
    if (interaction.type === INTERACTION.ping) return { type: INTERACTION_REPLY.pong }
    if (interaction.type === INTERACTION.autocomplete) {
      const choices = await new DiscordBotManager().suggest(interaction)
      return { type: INTERACTION_REPLY.autocomplete, data: { choices } }
    }

    // Discord gives up after three seconds and a cold ranking takes longer: the message
    // is announced now and filled in when the figures are there.
    void answerLater(interaction)
    return { type: INTERACTION_REPLY.deferredMessage }
  }
}

/** On a connection of its own: the request's transaction closes with the request. */
async function answerLater(interaction: DiscordInteraction) {
  try {
    const embed = await db.transaction(async (trx) =>
      transactionService.runWithTrx(trx, () => new DiscordBotManager().reply(interaction))
    )
    await completeDiscordReply(interaction, embed)
  } catch (error) {
    logger.error({ err: error }, 'could not answer a Discord command')
  }
}
