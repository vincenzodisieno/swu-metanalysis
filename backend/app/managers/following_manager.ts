import { Exception } from '@adonisjs/core/exceptions'
import Follow from '#models/follow'
import Player from '#models/player'
import type User from '#models/user'
import MetaManager, { archetypeKey } from '#managers/meta_manager'
import WeeklyManager from '#managers/weekly_manager'
import { tournamentScope } from '#managers/sql_scope'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import { aspectSql, baseArchetypeSql, leaderLabelSql } from '#constants/star_wars'
import type { ListFilter } from '#constants/list_query'
import {
  claimPlayerValidator,
  followDeckValidator,
  followPlayerValidator,
  weeklyMailValidator,
} from '#validators/following'

export type Deck = { leader: string; base: string }

/** What a reader chose, as little as a follow button needs to draw itself. */
export type FollowChoices = {
  playerId: number | null
  players: number[]
  decks: Deck[]
  weeklyMail: boolean
}

export type PlayedEvent = {
  entryId: number
  tournamentId: number
  type: string
  date: string
  country: string
  players: number
  /** Null while it is being played, and where no standings were published. */
  placement: number | null
  finished: boolean
  wins: number
  losses: number
  draws: number
  leader: string
  base: string
  aspect: string
}

export type FollowedPlayer = {
  id: number
  name: string
  profileImageUrl: string | null
  /** Under the filters in force, like the figures of every other page. */
  events: number
  wins: number
  losses: number
  draws: number
  bestPlacement: number | null
  lastEvent: PlayedEvent | null
}

export type FollowedDeck = Deck & {
  aspect: string | null
  /** Null where nobody brought the deck under the filters in force. */
  figures: {
    rank: number
    entries: number
    metaPercentage: number
    winPercentage: number
    metaWinPercentage: number
  } | null
  /** Points of share since the weekend before the last one. */
  metaDelta: number | null
}

export type Following = {
  me: FollowedPlayer | null
  players: FollowedPlayer[]
  decks: FollowedDeck[]
  weeklyMail: boolean
}

/** Enough for a whole team and its field, and a page that is still read at a glance. */
export const MOST_FOLLOWED = 30

/**
 * What a reader keeps an eye on: the player they are, other players, and decks.
 *
 * Nothing here says in public who an account is. Claiming to be a player only decides
 * whose season is shown to whoever claimed it, so nobody has to prove anything.
 */
export default class FollowingManager {
  async choices(user: User): Promise<FollowChoices> {
    const follows = await Follow.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .orderBy('id')

    const players: number[] = []
    const decks: Deck[] = []
    for (const { playerId, leader, base } of follows) {
      if (playerId !== null) players.push(playerId)
      else if (leader !== null && base !== null) decks.push({ leader, base })
    }

    return {
      playerId: user.playerId,
      players,
      decks,
      weeklyMail: user.weeklyMailLocale !== null,
    }
  }

  /** The same choices with how each of them is doing. */
  async overview(user: User, filters: ListFilter[]): Promise<Following> {
    const chosen = await this.choices(user)
    const mine = chosen.playerId === null ? [] : [chosen.playerId]
    const players = await this.readPlayers([...mine, ...chosen.players], filters)

    return {
      me: players.find((player) => player.id === chosen.playerId) ?? null,
      players: players.filter((player) => chosen.players.includes(player.id)),
      decks: await this.readDecks(chosen.decks, filters),
      weeklyMail: chosen.weeklyMail,
    }
  }

  async claimPlayer(user: User, payload: unknown): Promise<FollowChoices> {
    const { playerId } = await claimPlayerValidator.validate(payload)
    if (playerId !== null) await this.requirePlayer(playerId)

    user.playerId = playerId
    await this.save(user)
    return this.choices(user)
  }

  async followPlayer(user: User, payload: unknown): Promise<FollowChoices> {
    const { playerId, following } = await followPlayerValidator.validate(payload)
    await this.requirePlayer(playerId)

    return this.set(user, { playerId, leader: null, base: null }, following)
  }

  async followDeck(user: User, payload: unknown): Promise<FollowChoices> {
    const { leader, base, following } = await followDeckValidator.validate(payload)
    return this.set(user, { playerId: null, leader, base }, following)
  }

  /** Written to in the language they asked in, until they ask to stop. */
  async setWeeklyMail(user: User, payload: unknown): Promise<FollowChoices> {
    const { subscribed } = await weeklyMailValidator.validate(payload)
    user.weeklyMailLocale = subscribed ? localeService.get() : null
    await this.save(user)
    return this.choices(user)
  }

  private async requirePlayer(id: number): Promise<void> {
    await Player.findOrFail(id, { client: transactionService.getTransaction() })
  }

  private async set(
    user: User,
    what: { playerId: number | null; leader: string | null; base: string | null },
    following: boolean
  ): Promise<FollowChoices> {
    const client = transactionService.getTransaction()
    const row = { userId: user.id, ...what }

    if (!following) {
      await Follow.query({ client }).where(row).delete()
      return this.choices(user)
    }

    const chosen = await this.choices(user)
    const already = what.playerId === null ? chosen.decks.length : chosen.players.length
    if (already >= MOST_FOLLOWED) {
      throw new Exception(`At most ${MOST_FOLLOWED} can be followed`, {
        status: 422,
        code: 'E_TOO_MANY_FOLLOWED',
      })
    }
    await Follow.firstOrCreate(row, {}, { client })
    return this.choices(user)
  }

  private async save(user: User) {
    await user.useTransaction(transactionService.getTransaction()).save()
  }

  /** Each player's season under the filters, and the last event they played in it. */
  async readPlayers(ids: number[], filters: ListFilter[]): Promise<FollowedPlayer[]> {
    if (ids.length === 0) return []
    const scope = tournamentScope(filters)

    const result = await transactionService.getTransaction().rawQuery(
      `with played as (
         select e.player_id, e.id as "entryId", t.id as "tournamentId", t.type,
                to_char(t.date, 'YYYY-MM-DD') as date, t.country, t.players, t.finished,
                case when t.finished then e.rank end as placement,
                ${LEADER} as leader, ${BASE} as base, ${ASPECT} as aspect,
                record.*
         from entries e
         join tournaments t on t.id = e.tournament_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         cross join lateral (
           select count(*) filter (where m.winner = 'player')::int as wins,
                  count(*) filter (where m.winner = 'opponent')::int as losses,
                  count(*) filter (where m.winner = 'draw')::int as draws
           from matches m
           where m.entry_id = e.id and m.opponent_entry_id is not null
         ) record
         where e.player_id = any(:ids)${scope.sql}
       )
       select p.id, p.name, p.profile_image_url as "profileImageUrl",
              count(played."entryId")::int as events,
              coalesce(sum(played.wins), 0)::int as wins,
              coalesce(sum(played.losses), 0)::int as losses,
              coalesce(sum(played.draws), 0)::int as draws,
              min(played.placement) as "bestPlacement",
              (select to_jsonb(latest) - 'player_id' from (
                 select * from played own
                 where own.player_id = p.id
                 order by own.date desc, own."entryId" desc
                 limit 1
               ) latest) as "lastEvent"
       from players p
       left join played on played.player_id = p.id
       where p.id = any(:ids)
       group by p.id
       order by max(played.date) desc nulls last, p.name`,
      { ids, ...scope.bindings }
    )

    return result.rows as FollowedPlayer[]
  }

  /** The figures of the standings themselves, so a followed deck never disagrees with them. */
  private async readDecks(decks: Deck[], filters: ListFilter[]): Promise<FollowedDeck[]> {
    if (decks.length === 0) return []
    const scores = await new MetaManager().getDeckScores(filters)
    const places = new Map(scores.map((deck, at) => [archetypeKey(deck.leader, deck.base), at]))

    const read: FollowedDeck[] = []
    for (const { leader, base } of decks) {
      const at = places.get(archetypeKey(leader, base))
      const score = at === undefined ? null : scores[at]
      const movement = score
        ? await new WeeklyManager().getArchetypeMovement(leader, base, filters)
        : null

      read.push({
        leader,
        base,
        aspect: score?.aspect ?? null,
        figures: score && {
          rank: at! + 1,
          entries: score.entries,
          metaPercentage: score.metaPercentage,
          winPercentage: score.winPercentage,
          metaWinPercentage: score.metaWinPercentage,
        },
        metaDelta: movement?.metaDelta ?? null,
      })
    }
    return read
  }
}

const LEADER = leaderLabelSql('lc', 'e.leader_name')
const BASE = baseArchetypeSql('bc', 'e.base_name')
const ASPECT = aspectSql('bc', 'e.base_name')
