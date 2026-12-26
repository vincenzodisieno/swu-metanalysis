import JobManager from '#managers/job_manager'
import SocialAccounts from '#managers/social/accounts'
import SocialManager from '#managers/social_manager'
import userService from '#services/user_service'
import {
  answerSocialPostValidator,
  composeSocialPostValidator,
  connectSocialAccountValidator,
} from '#validators/social'
import { SOCIAL_POSTS_KEY } from '#constants/jobs'
import type { HttpContext } from '@adonisjs/core/http'

export default class SocialController {
  async index({}: HttpContext) {
    return { data: await new SocialManager().page() }
  }

  /** What the public pictures are drawn from, for whoever holds the key of a post. */
  async slides({ params }: HttpContext) {
    return { data: await new SocialManager().slides(params.key) }
  }

  async rewrite({ request }: HttpContext) {
    const payload = await request.validateUsing(composeSocialPostValidator)
    await new SocialManager().rewrite(payload)
    return { data: await new SocialManager().page() }
  }

  async answer({ params, request }: HttpContext) {
    const payload = await request.validateUsing(answerSocialPostValidator)
    await new SocialManager().answer(params.id, payload)
    return { data: await new SocialManager().page() }
  }

  /** Handed to the queue: Instagram takes its time to fetch ten pictures. */
  async publish({ params }: HttpContext) {
    const post = await new SocialManager().find(params.id)
    return new JobManager().dispatch(SOCIAL_POSTS_KEY, { post: post.id }, userService.getUserId())
  }

  async connect({ request }: HttpContext) {
    const payload = await request.validateUsing(connectSocialAccountValidator)
    await new SocialAccounts().connect(payload)
    return { data: await new SocialManager().page() }
  }

  async disconnect({}: HttpContext) {
    await new SocialAccounts().disconnect()
    return { data: await new SocialManager().page() }
  }
}
