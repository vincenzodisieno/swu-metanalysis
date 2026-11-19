import EntryManager from '#managers/entry_manager'
import { listEntriesValidator, searchBaseArchetypesValidator } from '#validators/entry'
import type { HttpContext } from '@adonisjs/core/http'

export default class EntriesController {
  /** Backs the archetype picker; see EntryManager.baseArchetypes. */
  async baseArchetypes({ request }: HttpContext) {
    const { q } = await request.validateUsing(searchBaseArchetypesValidator)
    return { data: await new EntryManager().baseArchetypes(q ?? '') }
  }

  async index({ request }: HttpContext) {
    const params = await request.validateUsing(listEntriesValidator)
    const manager = new EntryManager()
    const entries = await manager.list(params)

    return { data: entries.all().map((entry) => manager.summarize(entry)), meta: entries.getMeta() }
  }

  async summary({ request }: HttpContext) {
    const params = await request.validateUsing(listEntriesValidator)
    return { data: await new EntryManager().summary(params.q) }
  }

  async show({ params }: HttpContext) {
    return { data: await new EntryManager().detail(params.id) }
  }
}
