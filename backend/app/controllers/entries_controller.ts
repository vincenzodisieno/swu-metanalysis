import EntryManager from '#managers/entry_manager'
import type { HttpContext } from '@adonisjs/core/http'

export default class EntriesController {
  async show({ params }: HttpContext) {
    return { data: await new EntryManager().detail(params.id) }
  }
}
