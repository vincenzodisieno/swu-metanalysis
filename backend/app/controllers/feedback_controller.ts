import FeedbackManager from '#managers/feedback_manager'
import {
  answerFeedbackValidator,
  sendFeedbackValidator,
  voteFeedbackValidator,
} from '#validators/feedback'
import type { HttpContext } from '@adonisjs/core/http'

export default class FeedbackController {
  async index({ auth }: HttpContext) {
    return { data: await new FeedbackManager().published(auth.user ?? null) }
  }

  async store({ auth, request, response }: HttpContext) {
    const payload = await request.validateUsing(sendFeedbackValidator)
    const agent = request.header('user-agent') ?? null
    await new FeedbackManager().send(payload, auth.user ?? null, agent)
    return response.created({ data: { received: true } })
  }

  async vote({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(voteFeedbackValidator)
    return { data: await new FeedbackManager().vote(auth.getUserOrFail(), params.id, payload) }
  }

  async received() {
    return { data: await new FeedbackManager().received() }
  }

  async answer({ params, request }: HttpContext) {
    const payload = await request.validateUsing(answerFeedbackValidator)
    await new FeedbackManager().answer(params.id, payload)
    return { data: await new FeedbackManager().received() }
  }

  async destroy({ params }: HttpContext) {
    await new FeedbackManager().remove(params.id)
    return { data: await new FeedbackManager().received() }
  }
}
