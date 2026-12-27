import encryption from '@adonisjs/core/services/encryption'
import { Exception } from '@adonisjs/core/exceptions'
import SocialChannel from '#models/social_channel'
import { webhookName } from '#services/discord_webhook'
import transactionService from '#services/transaction_service'
import { connectSocialChannelValidator } from '#validators/social'

/** The Discord channel the page goes out to as well. Its webhook never leaves the backend. */
export default class SocialChannels {
  async current(): Promise<{ name: string } | null> {
    const channel = await this.find()
    return channel && { name: channel.name }
  }

  /** Asked of Discord before it is kept, so an address cut short is refused right away. */
  async connect(payload: unknown): Promise<void> {
    const { webhook } = await connectSocialChannelValidator.validate(payload)
    const name = await webhookName(webhook).catch((error: Error) => {
      throw new Exception(error.message, { status: 422, code: 'E_DISCORD_REFUSED' })
    })
    await this.disconnect()
    await SocialChannel.create(
      { name, webhook: encryption.encrypt(webhook) },
      { client: transactionService.getTransaction() }
    )
  }

  async disconnect(): Promise<void> {
    await SocialChannel.query({ client: transactionService.getTransaction() }).delete()
  }

  /** Where to post, or null with no channel. */
  async webhook(): Promise<string | null> {
    const channel = await this.find()
    if (!channel) return null

    const webhook = encryption.decrypt<string>(channel.webhook)
    if (!webhook) throw new Error('The Discord webhook cannot be read any more: connect it again')
    return webhook
  }

  private find(): Promise<SocialChannel | null> {
    return SocialChannel.query({ client: transactionService.getTransaction() }).first()
  }
}
