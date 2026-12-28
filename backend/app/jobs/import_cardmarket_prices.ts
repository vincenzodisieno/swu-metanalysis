import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'
import db from '@adonisjs/lucid/services/db'
import CardmarketManager from '#managers/cardmarket_manager'
import transactionService from '#services/transaction_service'

/** Once a day, after Cardmarket has rebuilt its files; a second run overwrites the first. */
export default class ImportCardmarketPrices extends BaseJob<Record<string, never>> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 2,
  }

  async perform() {
    const manager = new CardmarketManager()
    this.report({ status: 'running', progress: 10, message: 'downloading the price guide' })
    const files = await manager.download()

    this.report({ status: 'running', progress: 60, message: 'pairing products and cards' })
    const trx = await db.transaction()
    try {
      const result = await transactionService.runWithTrx(trx, () => manager.import(files))
      await trx.commit()
      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
