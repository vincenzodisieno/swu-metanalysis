import ReleaseManager from '#managers/release_manager'
import ReleaseTransformer from '#transformers/release_transformer'
import { listReleasesValidator } from '#validators/release'
import type { HttpContext } from '@adonisjs/core/http'

export default class ReleasesController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listReleasesValidator)
    const manager = new ReleaseManager()
    const releases = await manager.list(params)

    return serialize(ReleaseTransformer.paginate(releases.all(), releases.getMeta()))
  }

  /**
   * What the dialog on entry shows. Its own route rather than the first row of
   * the list: the client asks a question - "is there something I have not seen"
   * - and a page of results is a worse answer to it than one release.
   */
  async latest({ serialize }: HttpContext) {
    const release = await new ReleaseManager().latest()

    return serialize(ReleaseTransformer.transform(release))
  }
}
