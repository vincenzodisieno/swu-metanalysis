import logger from '@adonisjs/core/services/logger'
import Feedback from '#models/feedback'
import FeedbackVote from '#models/feedback_vote'
import type User from '#models/user'
import { announceFeedback } from '#services/discord_service'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import type { FeedbackKind, FeedbackState } from '#constants/feedback'
import {
  answerFeedbackValidator,
  sendFeedbackValidator,
  voteFeedbackValidator,
} from '#validators/feedback'

/** What everybody sees of an item: the title it was published under, never the message. */
export type PublicFeedback = {
  id: number
  kind: FeedbackKind
  state: FeedbackState
  title: string
  votes: number
  /** Whether the reader is one of them. */
  wanted: boolean
}

export type ReceivedFeedback = {
  id: number
  kind: FeedbackKind
  state: FeedbackState
  title: string | null
  message: string
  contact: string | null
  path: string | null
  agent: string | null
  createdAt: string
  votes: number
}

const RECEIVED_LIMIT = 200

/**
 * Where readers report what is broken and ask for what is missing.
 *
 * Anybody may write, with no account. Nothing they write is shown to others: whoever runs
 * the site publishes an item by giving it a title, and readers with an account can then
 * say they want it too.
 */
export default class FeedbackManager {
  async send(payload: unknown, user: User | null, agent: string | null): Promise<void> {
    const { kind, message, contact, path, website } = await sendFeedbackValidator.validate(payload)
    // Answered like any other, so the program that filled the field in learns nothing.
    if (website) return

    const trx = transactionService.getTransaction()
    await Feedback.create(
      {
        kind,
        message,
        contact: contact ?? null,
        path: path ?? null,
        agent: agent?.slice(0, 300) ?? null,
        locale: localeService.get(),
        userId: user && !user.isGuest ? user.id : null,
        state: 'new',
      },
      { client: trx }
    )

    trx.after('commit', () => {
      announceFeedback({ kind, message, path: path ?? null }).catch((error) => {
        logger.error({ err: error }, 'could not post the feedback to Discord')
      })
    })
  }

  /** The published items, the most wanted first and the finished ones last. */
  async published(user: User | null): Promise<PublicFeedback[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select f.id, f.kind, f.state, f.title,
              count(v.id)::int as votes,
              coalesce(bool_or(v.user_id = :reader), false) as wanted
       from feedback f
       left join feedback_votes v on v.feedback_id = f.id
       where f.title is not null
       group by f.id
       order by f.state in ('done', 'declined'), votes desc, f.created_at desc`,
      { reader: user?.id ?? 0 }
    )
    return result.rows as PublicFeedback[]
  }

  /** Everything that came in, for whoever answers it: what nobody has read yet comes first. */
  async received(): Promise<ReceivedFeedback[]> {
    const result = await transactionService.getTransaction().rawQuery(
      `select f.id, f.kind, f.state, f.title, f.message, f.contact, f.path, f.agent,
              f.created_at as "createdAt",
              (select count(*)::int from feedback_votes v where v.feedback_id = f.id) as votes
       from feedback f
       order by f.state <> 'new', f.created_at desc
       limit ${RECEIVED_LIMIT}`
    )
    return result.rows as ReceivedFeedback[]
  }

  async answer(id: number | string, payload: unknown): Promise<void> {
    const { state, title } = await answerFeedbackValidator.validate(payload)
    const item = await this.find(id)
    item.merge({ state, title: title || null })
    await item.save()
  }

  /** For what should never have been sent: an answer keeps the item, this does not. */
  async remove(id: number | string): Promise<void> {
    const item = await this.find(id)
    await item.delete()
  }

  async vote(user: User, id: number | string, payload: unknown): Promise<PublicFeedback[]> {
    const { wanted } = await voteFeedbackValidator.validate(payload)
    const client = transactionService.getTransaction()
    const item = await Feedback.query({ client })
      .where('id', Number(id))
      .whereNotNull('title')
      .firstOrFail()

    const vote = { feedbackId: item.id, userId: user.id }
    if (wanted) await FeedbackVote.firstOrCreate(vote, {}, { client })
    else await FeedbackVote.query({ client }).where(vote).delete()
    return this.published(user)
  }

  private find(id: number | string): Promise<Feedback> {
    return Feedback.findOrFail(Number(id), { client: transactionService.getTransaction() })
  }
}
