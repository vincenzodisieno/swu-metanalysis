import EntryManager from '#managers/entry_manager'
import { listEntriesValidator } from '#validators/entry'
import type { HttpContext } from '@adonisjs/core/http'

export default class EntriesController {
  async index({ request }: HttpContext) {
    const params = await request.validateUsing(listEntriesValidator)
    const manager = new EntryManager()
    const entries = await manager.list(params)

    return { data: entries.all().map((entry) => manager.summarize(entry)), meta: entries.getMeta() }
  }

  async show({ params }: HttpContext) {
    return { data: await new EntryManager().detail(params.id) }
  }
}
