import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import env from '#start/env'
import { DISCORD_COMMANDS } from '#constants/discord'

/**
 * Tells Discord which commands the bot offers. Run by hand, and only when they change:
 * the token is the one key that acts as the bot, so it is given to this command and
 * stored nowhere.
 */
export default class RegisterDiscordCommands extends BaseCommand {
  static commandName = 'discord:register'
  static description = 'Publish the bot commands to Discord (needs DISCORD_BOT_TOKEN)'

  static options: CommandOptions = { startApp: true }

  async run() {
    const application = env.get('DISCORD_APPLICATION_ID')
    const token = env.get('DISCORD_BOT_TOKEN')
    if (!application || !token) {
      this.logger.error('DISCORD_APPLICATION_ID and DISCORD_BOT_TOKEN are both needed')
      this.exitCode = 1
      return
    }

    const response = await fetch(
      `https://discord.com/api/v10/applications/${application}/commands`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'authorization': `Bot ${token}` },
        body: JSON.stringify(DISCORD_COMMANDS),
        signal: AbortSignal.timeout(15_000),
      }
    )
    if (!response.ok) {
      this.logger.error(`Discord refused: HTTP ${response.status} ${await response.text()}`)
      this.exitCode = 1
      return
    }
    this.logger.success(`${DISCORD_COMMANDS.length} commands published`)
  }
}
