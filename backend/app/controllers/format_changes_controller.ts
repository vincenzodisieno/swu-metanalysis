import FormatChangeManager from '#managers/format_change_manager'
import FormatChangeTransformer from '#transformers/format_change_transformer'
import {
  createFormatChangeValidator,
  formatChangeImpactValidator,
  listFormatChangesValidator,
  updateFormatChangeValidator,
} from '#validators/format_change'
import type { HttpContext } from '@adonisjs/core/http'

export default class FormatChangesController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listFormatChangesValidator)
    const manager = new FormatChangeManager()
    const rows = await manager.list(params)

    return serialize(FormatChangeTransformer.paginate(rows.all(), rows.getMeta()))
  }

  /**
   * What one announcement did to the metagame it landed in.
   *
   * Public, like the changes themselves: a ban is the most-read thing that
   * happens to a format, and "what changed afterwards" is the question every
   * reader has about it.
   */
  async impact({ request, response }: HttpContext) {
    const params = await request.validateUsing(formatChangeImpactValidator)

    const result = await new FormatChangeManager().impact(params.format, params.effectiveOn)
    if (!result) {
      return response.notFound({ errors: [{ message: 'No stretch on either side of it yet' }] })
    }

    return { data: result }
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new FormatChangeManager()

    return serialize(FormatChangeTransformer.transform(await manager.get(params.id)))
  }

  async store({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(createFormatChangeValidator)
    const manager = new FormatChangeManager()

    return serialize(FormatChangeTransformer.transform(await manager.create(payload)))
  }

  async update({ params, request, serialize }: HttpContext) {
    const payload = await request.validateUsing(updateFormatChangeValidator)
    const manager = new FormatChangeManager()

    return serialize(FormatChangeTransformer.transform(await manager.update(params.id, payload)))
  }

  async destroy({ params }: HttpContext) {
    const manager = new FormatChangeManager()
    await manager.delete(params.id)

    return { message: 'Format change deleted successfully' }
  }
}
