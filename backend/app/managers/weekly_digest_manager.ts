import encryption from '@adonisjs/core/services/encryption'
import { DateTime } from 'luxon'
import User from '#models/user'
import FollowingManager, { type Deck, type FollowedPlayer } from '#managers/following_manager'
import MetaManager, { archetypeKey, type DeckScore } from '#managers/meta_manager'
import WeeklyManager, { type WeeklyReport } from '#managers/weekly_manager'
import transactionService from '#services/transaction_service'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import { previousWeek, weekRange, type IsoDate } from '#constants/weeks'
import type { CardLocale } from '#constants/cards'
import type { ListFilter } from '#constants/list_query'

export type DigestDeck = Deck & {
  metaPercentage: number
  /** Points since the week before; null where nobody had brought it. */
  metaDelta: number | null
  winPercentage: number
}

export type Digest = {
  week: IsoDate
  /** The Saturday, which is what people call the week. */
  weekend: IsoDate
  tournaments: number
  entries: number
  mostPlayed: DigestDeck[]
  /** The followed decks somebody brought that week. */
  followedDecks: DigestDeck[]
  me: FollowedPlayer | null
  /** The followed players who played that week. */
  followedPlayers: FollowedPlayer[]
  winners: WeeklyReport['winners']
}

/** One week of the format, computed once and shared by every mail about it. */
export type DigestWeek = Pick<
  Digest,
  'week' | 'weekend' | 'tournaments' | 'entries' | 'winners'
> & { decks: DigestDeck[] }

const MOST_PLAYED = 5
const WINNERS = 3
const UNSUBSCRIBE = 'weekly-mail'

/**
 * The Monday mail: the week everybody played, then the part of it the reader follows.
 *
 * Only for whoever asked, and with a way out in every message that works without
 * signing in.
 */
export default class WeeklyDigestManager {
  /** Everybody who wants it and has not been written to about this week. */
  recipients(week: IsoDate): Promise<User[]> {
    return User.query({ client: transactionService.getTransaction() })
      .whereNotNull('weekly_mail_locale')
      .whereNotNull('email_verified_at')
      .where((query) => {
        query.whereNull('weekly_mail_week').orWhere('weekly_mail_week', '<', week)
      })
      .orderBy('id')
  }

  /** Null for a week nobody played in: there is nothing to write about. */
  async readWeek(week: IsoDate): Promise<DigestWeek | null> {
    const premier: ListFilter[] = [{ field: 'format', operator: 'eq', value: DEFAULT_FORMAT }]
    const report = await new WeeklyManager().getWeeklyReport(week, premier)
    if (report.totals.tournaments === 0) return null

    const meta = new MetaManager()
    const decks = await meta.getDeckScores([...premier, datesOf(week)])
    const before = await meta.getDeckScores([...premier, datesOf(previousWeek(week))])

    return {
      week: report.week.start,
      weekend: report.week.weekend,
      tournaments: report.totals.tournaments,
      entries: report.totals.entries,
      winners: report.winners.slice(0, WINNERS),
      decks: withMovement(decks, before),
    }
  }

  async compose(user: User, week: DigestWeek): Promise<Digest> {
    const following = new FollowingManager()
    const { playerId, players, decks } = await following.choices(user)
    const wanted = new Set(decks.map((deck) => archetypeKey(deck.leader, deck.base)))
    const mine = playerId === null ? [] : [playerId]
    // Every format: somebody who follows a player wants their weekend, whatever was played.
    const seasons = await following.readPlayers([...mine, ...players], [datesOf(week.week)])
    const played = seasons.filter((player) => player.events > 0)

    return {
      week: week.week,
      weekend: week.weekend,
      tournaments: week.tournaments,
      entries: week.entries,
      winners: week.winners,
      mostPlayed: week.decks.slice(0, MOST_PLAYED),
      followedDecks: week.decks.filter((deck) => wanted.has(archetypeKey(deck.leader, deck.base))),
      me: played.find((player) => player.id === playerId) ?? null,
      followedPlayers: played.filter((player) => player.id !== playerId),
    }
  }

  /** Written before the mail leaves, so that no run of the job writes twice. */
  async markWritten(user: User, week: IsoDate) {
    await this.setWeek(user, DateTime.fromISO(week))
  }

  /** The mail did not leave: the next run may try again. */
  async markUnwritten(user: User) {
    await this.setWeek(user, null)
  }

  private async setWeek(user: User, week: DateTime | null) {
    user.weeklyMailWeek = week
    await user.useTransaction(transactionService.getTransaction()).save()
  }

  /** Good for as long as the account exists: an old mail must still be able to stop them. */
  unsubscribeToken(user: User): string {
    return encryption.getMessageVerifier().sign(user.id, undefined, UNSUBSCRIBE)
  }

  /** The language they were being written in, or null for a link that is not one of ours. */
  async unsubscribe(token: string): Promise<{ locale: CardLocale } | null> {
    const id = encryption.getMessageVerifier().unsign<number>(token, UNSUBSCRIBE)
    if (id === null) return null

    const client = transactionService.getTransaction()
    const user = await User.query({ client }).where('id', id).first()
    if (!user) return null

    const locale = user.weeklyMailLocale ?? 'en'
    user.weeklyMailLocale = null
    await user.useTransaction(client).save()
    return { locale }
  }
}

function datesOf(week: IsoDate): ListFilter {
  const { from, to } = weekRange(week)
  return { field: 'date', operator: 'between', value: [from, to] }
}

/** Most played first, each with how far its share moved since the week before. */
function withMovement(decks: DeckScore[], before: DeckScore[]): DigestDeck[] {
  const shares = new Map(
    before.map((deck) => [archetypeKey(deck.leader, deck.base), deck.metaPercentage])
  )

  const moved: DigestDeck[] = []
  for (const { leader, base, metaPercentage, winPercentage } of decks) {
    const previous = shares.get(archetypeKey(leader, base))
    const metaDelta = previous === undefined ? null : metaPercentage - previous
    moved.push({ leader, base, metaPercentage, metaDelta, winPercentage })
  }
  return moved.sort((a, b) => b.metaPercentage - a.metaPercentage)
}
