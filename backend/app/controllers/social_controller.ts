import JobManager from '#managers/job_manager'
import SocialAccounts from '#managers/social/accounts'
import SocialChannels from '#managers/social/channels'
import SocialManager from '#managers/social_manager'
import userService from '#services/user_service'
import {
  answerSocialPostValidator,
  composeSocialPostValidator,
  connectSocialAccountValidator,
  connectSocialChannelValidator,
  publishSocialDayValidator,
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

  async write({ request }: HttpContext) {
    const payload = await request.validateUsing(composeSocialPostValidator)
    await new SocialManager().write(payload)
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
    return publishing([post.id])
  }

  /** Whatever the day still has to put out, posts and stories. */
  async publishDay({ request }: HttpContext) {
    const { day } = await request.validateUsing(publishSocialDayValidator)
    return publishing(await new SocialManager().waitingOn(day))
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

  async connectChannel({ request }: HttpContext) {
    const payload = await request.validateUsing(connectSocialChannelValidator)
    await new SocialChannels().connect(payload)
    return { data: await new SocialManager().page() }
  }

  async disconnectChannel({}: HttpContext) {
    await new SocialChannels().disconnect()
    return { data: await new SocialManager().page() }
  }
}

const publishing = (posts: number[]) =>
  new JobManager().dispatch(SOCIAL_POSTS_KEY, { posts }, userService.getUserId())
