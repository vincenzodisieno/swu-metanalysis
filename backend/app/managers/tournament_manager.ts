import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { levelRankSql, thresholdSql } from '#constants/event_levels'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Tournament from '#models/tournament'
import Organizer from '#models/organizer'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { equals } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import { FORMATS, type LeaderboardEntry } from '#constants/tournaments'
import { bracketRanks, firstCut, type Pairing } from '#constants/bracket'
import {
  SET_IN_ORDER,
  aspectSql,
  baseArchetypeSql,
  leaderLabelSql,
  type SwuSet,
} from '#constants/star_wars'
import transactionService from '#services/transaction_service'
import FormatChangeManager from '#managers/format_change_manager'
import Entry from '#models/entry'
import DeckCard from '#models/deck_card'
import { hiddenAmong } from '#managers/hidden_players'
import { lockPlayers } from '#managers/player_joins'
import { renamedAt, takeName } from '#managers/player_names'
import type { NamedRow } from '#managers/player_renames'
import Player from '#models/player'
import CardManager from '#managers/card_manager'
import { cardKey } from '#constants/cards'
import { namesArchetype, type DeckState, type DeckZone } from '#constants/matches'
import type { ScrapedTournamentData, RoundData, PlayerData } from '#managers/scraper_manager'

type EntryDraft = {
  playerName: string
  rank: number | null
  leaderName: string
  baseName: string
  /** melee's card slugs, where it linked them. See meleeSlug. */
  leaderSlug: string | null
  baseSlug: string | null
  decklistUrl: string | null
  deckState: DeckState
  slots: { name: string; quantity: number; zone: DeckZone; slug?: string | null }[]
}

export type PlacesReport = {
  countries: { country: string; tournaments: number; players: number; lastDate: string | null }[]
  venues: {
    country: string
    location: string
    tournaments: number
    players: number
    lastDate: string | null
    organizerId: number | null
    organizer: string | null
  }[]
  upcoming: {
    country: string
    city: string
    name: string
    format: string
    date: string
    players: number | null
    infoUrl: string | null
    meleeLink: string | null
  }[]
}

export default class TournamentManager extends ReadManager<typeof Tournament> {
  protected model = Tournament
  protected filters = [
    equals<typeof Tournament>('format'),
    equals<typeof Tournament>('country'),
    equals<typeof Tournament>('type'),
    equals<typeof Tournament>('set'),
  ]

  // Table-qualified so a future join cannot make `set` or `type` ambiguous.
  protected modifiers: ModifierMap = {
    format: { column: 'tournaments.format', operators: ['eq', 'in'], sortable: true },
    // Lets the organizer page reuse this list instead of an endpoint of its own.
    organizerId: { column: 'tournaments.organizer_id', operators: ['eq'], sortable: false },
    country: {
      column: 'tournaments.country',
      operators: ['eq', 'in', 'contains'],
      sortable: true,
    },
    set: { column: 'tournaments.set', operators: ['eq', 'in'], sortable: true },
    type: { column: 'tournaments.type', operators: ['eq', 'in', 'contains'], sortable: true },
    // The shop and the town, which is how somebody remembers an event they were at.
    location: { column: 'tournaments.location', operators: ['contains'] },
    level: {
      column: 'tournaments.type',
      operators: ['eq', 'gte'],
      where: (query, filter) => {
        if (typeof filter.value !== 'string' || filter.value === '') return
        query.whereRaw(`${levelRankSql('tournaments')} >= ${thresholdSql('?')}`, [filter.value])
      },
    },
    date: {
      column: 'tournaments.date',
      operators: ['eq', 'gte', 'lte', 'between'],
      sortable: true,
    },
    players: {
      column: 'tournaments.players',
      operators: ['eq', 'gte', 'lte', 'between'],
      sortable: true,
    },
  }

  protected defaultSort: ListSort[] = [{ field: 'date', direction: 'desc' }]

  /**
   * Past venues and announced events, grouped by country. Archive venues
   * ("FFG Dallas Fort Worth, USA") and calendar cities ("Dallas") are not joined
   * on purpose: a guessed match is wrong too often. Country is the shared key.
   */
  async places(country?: string): Promise<PlacesReport> {
    const trx = transactionService.getTransaction()
    const bindings = { country: country ?? '' }

    const countries = await trx.rawQuery(
      `select t.country,
              count(*)::int as tournaments,
              coalesce(sum(t.players), 0)::int as players,
              max(t.date)::text as "lastDate"
       from tournaments t
       where t.country <> '' and (:country = '' or t.country = :country)
       group by t.country
       order by count(*) desc, t.country`,
      bindings
    )

    const venues = await trx.rawQuery(
      `select t.country, t.location,
              count(*)::int as tournaments,
              coalesce(sum(t.players), 0)::int as players,
              max(t.date)::text as "lastDate",
              max(o.id)::int as "organizerId",
              max(o.name) as organizer
       from tournaments t
       left join organizers o on o.id = t.organizer_id
       where t.location <> '' and (:country = '' or t.country = :country)
       group by t.country, t.location
       order by count(*) desc, t.location`,
      bindings
    )

    // Past calendar entries are already in the archive as tournaments.
    const upcoming = await trx.rawQuery(
      `select u.country, u.city, u.name, u.format, u.date::text as date,
              u.players, u.info_url as "infoUrl", u.melee_link as "meleeLink"
       from upcoming_tournaments u
       where u.date >= current_date and (:country = '' or u.country = :country)
       order by u.date, u.country, u.city`,
      bindings
    )

    return {
      countries: (countries.rows as Record<string, unknown>[]).map((row) => ({
        country: String(row.country),
        tournaments: Number(row.tournaments ?? 0),
        players: Number(row.players ?? 0),
        lastDate: (row.lastDate as string | null) ?? null,
      })),
      venues: (venues.rows as Record<string, unknown>[]).map((row) => ({
        country: String(row.country ?? ''),
        location: String(row.location),
        tournaments: Number(row.tournaments ?? 0),
        players: Number(row.players ?? 0),
        lastDate: (row.lastDate as string | null) ?? null,
        organizerId: row.organizerId === null ? null : Number(row.organizerId),
        organizer: (row.organizer as string | null) ?? null,
      })),
      upcoming: (upcoming.rows as Record<string, unknown>[]).map((row) => ({
        country: String(row.country ?? ''),
        city: String(row.city ?? ''),
        name: String(row.name ?? ''),
        format: String(row.format ?? ''),
        date: String(row.date),
        players: row.players === null ? null : Number(row.players),
        infoUrl: (row.infoUrl as string | null) ?? null,
        meleeLink: (row.meleeLink as string | null) ?? null,
      })),
    }
  }

  /**
   * Filter-bar values, taken from the data. `latestSet` is the default scope of
   * the data pages: a meta averaged over every set describes no format anyone plays.
   */
  async facets() {
    const trx = transactionService.getTransaction()
    const rows = await trx.rawQuery(
      `select facet, value from (
         select 'set' as facet, "set" as value from tournaments where "set" <> ''
         union all
         select 'country', country from tournaments where country <> ''
         union all
         select 'type', type from tournaments where type <> ''
       ) values
       group by facet, value
       order by facet, value`
    )

    const of = (facet: string) =>
      (rows.rows as Record<string, unknown>[])
        .filter((row) => row.facet === facet)
        .map((row) => String(row.value))

    // Ranked types only: the "and above" filter needs a place on the ladder.
    const levels = await trx.rawQuery<{ rows: { type: string; rank: number }[] }>(
      `select type, rank from event_levels order by rank, type`
    )

    const sets = of('set')
    return {
      formats: [...FORMATS],
      sets: [...sets].sort(
        (a, b) => SET_IN_ORDER.indexOf(a as SwuSet) - SET_IN_ORDER.indexOf(b as SwuSet)
      ),
      countries: of('country'),
      types: of('type'),
      levels: levels.rows,
      latestSet: latestOf(sets),
      // Here rather than its own endpoint: the filter bar loads its values once per session.
      periods: await new FormatChangeManager().periods(),
    }
  }

  protected preload(
    query: ModelQueryBuilderContract<typeof Tournament, Tournament>,
    context: QueryContext
  ) {
    super.preload(query, context)

    query.select('tournaments.*').select(
      db.raw(
        `greatest(tournaments.players - (
          select count(*)
          from entries e
          where e.tournament_id = tournaments.id
            and exists (select 1 from deck_cards dc where dc.entry_id = e.id and dc.zone = 'main')
        ), 0) as "missingDecks"`
      )
    )

    /*
     * A correlated subquery like `missingDecks`, cheaper than preloading an entry
     * per listed tournament. Only `rank = 1` of a finished event: missing standings
     * answer null rather than a guess, and mid-event first place is not a winner.
     */
    query.select(
      db.raw(
        `(select json_build_object(
             'playerId', p.id,
             'playerName', p.name,
             'leader', ${leaderLabelSql('lc', 'e.leader_name')},
             'base', ${baseArchetypeSql('bc', 'e.base_name')},
             'aspect', ${aspectSql('bc', 'e.base_name')}
           )
         from entries e
         join players p on p.id = e.player_id
         left join cards lc on lc.id = e.leader_card_id
         left join cards bc on bc.id = e.base_card_id
         where e.tournament_id = tournaments.id and e."rank" = 1 and tournaments.finished
         limit 1) as "winner"`
      )
    )

    if (context === 'get') {
      query.preload('organizer')

      query
        .preload('entries', (entries) =>
          entries.preload('player').preload('leaderCard').preload('baseCard').withCount('cards')
        )
        .preload('rounds', (rounds) => rounds.preload('matches', (m) => m.where('original', true)))
    }
    return query
  }

  async import(data: ScrapedTournamentData) {
    if (!data.tournament.meleeLink) {
      throw new Error('Cannot import a tournament without a meleeLink')
    }
    if (!data.tournament.date) {
      throw new Error(`Missing date for tournament: ${data.tournament.meleeLink}`)
    }
    const trx = transactionService.getTransaction()
    await lockPlayers()

    /*
     * Contact details are refreshed on every sighting. A page that names no
     * organizer keeps the existing link: melee sometimes omits it on a re-read.
     */
    const scraped = data.tournament.organizer
    const organizer = scraped
      ? await Organizer.updateOrCreate(
          { meleeId: scraped.meleeId },
          {
            meleeId: scraped.meleeId,
            name: scraped.name,
            email: scraped.email ?? null,
            links: scraped.links,
            contactedAt: DateTime.now(),
          },
          { client: trx }
        )
      : null

    const tournament = await Tournament.updateOrCreate(
      { meleeLink: data.tournament.meleeLink },
      {
        type: data.tournament.type ?? '',
        players: data.tournament.players ?? 0,
        set: data.tournament.set ?? '',
        location: data.tournament.location ?? '',
        country: data.tournament.country ?? '',
        structure: data.tournament.structure ?? '',
        meleeLink: data.tournament.meleeLink,
        format: data.tournament.format,
        finished: data.tournament.finished ?? true,
        cutSize: firstCut(pairingsOf(data), data.tournament.structure ?? ''),
        date: DateTime.fromFormat(data.tournament.date, 'yyyy-MM-dd'),
        namesReadAt: DateTime.now(),
        ...(organizer ? { organizerId: organizer.id } : {}),
      },
      { client: trx }
    )

    await this.followRenames(tournament.id, data)

    // Rebuilt rather than merged (deletes cascade to deck cards and matches), so
    // cards dropped from a list edited on melee do not linger.
    await tournament.useTransaction(trx).related('rounds').query().delete()
    await tournament.useTransaction(trx).related('entries').query().delete()

    const entryIdByPlayer = await this.createEntries(tournament.id, data)

    for (const roundData of data.rounds) {
      const round = await tournament
        .related('rounds')
        .create({ name: roundData.roundName }, { client: trx })
      await round
        .related('matches')
        .createMany(this.buildMatchRows(roundData, entryIdByPlayer), { client: trx })
    }

    return tournament
  }

  /**
   * Whoever changed name between two imports of one tournament, while the first is still
   * there to compare: rebuilt under the new name, it would be the tournament of a stranger.
   * Only the certain ones; the others are looked up on melee afterwards.
   */
  private async followRenames(tournamentId: number, data: ScrapedTournamentData): Promise<void> {
    const rows = data.leaderboard.map(namedRowOf)
    for (const renamed of await renamedAt(tournamentId, rows)) {
      if (renamed.byDeck && renamed.row.playerId === null) await takeName(renamed)
    }
  }

  /**
   * Merges standings (rank, usually the decklist) with pairings, the only source
   * for a player who dropped before the final standings.
   */
  private collectDrafts(data: ScrapedTournamentData): Map<string, EntryDraft> {
    const drafts = new Map<string, EntryDraft>()

    const upsert = (name: string, player: PlayerData, rank: number | null) => {
      if (!name || name === 'BYE') return
      const existing = drafts.get(name)
      const decklist = player.decklistData

      const draft: EntryDraft = existing ?? {
        playerName: name,
        rank: null,
        leaderName: 'Unknown',
        baseName: 'Unknown',
        leaderSlug: null,
        baseSlug: null,
        decklistUrl: null,
        deckState: 'absent',
        slots: [],
      }

      if (rank !== null) draft.rank = rank
      // A published list is the authoritative spelling.
      if (decklist?.leader && decklist.leader !== 'Unknown') {
        draft.leaderName = decklist.leader
        draft.leaderSlug = decklist.leaderSlug ?? null
      } else if (draft.leaderName === 'Unknown' && player.leader) draft.leaderName = player.leader

      if (decklist?.base && decklist.base !== 'Unknown') {
        draft.baseName = decklist.base
        draft.baseSlug = decklist.baseSlug ?? null
      } else if (draft.baseName === 'Unknown' && player.base) draft.baseName = player.base

      // A row without a list must not reset a list already read to absent.
      if (decklist) draft.deckState = decklist.state

      if (player.decklistUrl) draft.decklistUrl = player.decklistUrl
      if (decklist && draft.slots.length === 0) {
        draft.slots = [
          ...decklist.mainDeck.map((card) => ({ ...card, zone: 'main' as const })),
          ...decklist.sideboard.map((card) => ({ ...card, zone: 'side' as const })),
        ]
      }

      drafts.set(name, draft)
    }

    for (const entry of data.leaderboard) {
      upsert(
        entry.playerName,
        {
          name: entry.playerName,
          leader: entry.leader,
          base: entry.base,
          decklistUrl: entry.decklistUrl ?? null,
          decklistData: entry.decklistData ?? null,
        },
        entry.rank
      )
    }

    for (const round of data.rounds) {
      for (const match of round.matches) {
        upsert(match.player1.name, match.player1, null)
        upsert(match.player2.name, match.player2, null)
      }
    }

    const finished = bracketRanks(pairingsOf(data), (name) => drafts.get(name)?.rank ?? null)
    for (const [name, rank] of finished ?? []) drafts.get(name)!.rank = rank

    return drafts
  }

  private async createEntries(
    tournamentId: number,
    data: ScrapedTournamentData
  ): Promise<Map<string, number>> {
    const trx = transactionService.getTransaction()
    const drafts = [...this.collectDrafts(data).values()]
    if (drafts.length === 0) return new Map()

    /*
     * A Limited "list" is an opened pool, not a chosen deck, and often wrong.
     * Blanked to the 'Unknown' pair, which the meta queries read as "no archetype"
     * (KNOWN in meta_manager), rather than skipped.
     */
    if (data.tournament.format === 'Limited') {
      for (const draft of drafts) {
        draft.slots = []
        draft.leaderName = 'Unknown'
        draft.baseName = 'Unknown'
        draft.leaderSlug = null
        draft.baseSlug = null
        draft.deckState = 'absent'
        draft.decklistUrl = null
      }
    }

    // Only the standings carry avatars; other players keep what an earlier import found.
    const avatarByPlayer = new Map(
      data.leaderboard
        .filter((entry) => entry.profileImageUrl)
        .map((entry) => [entry.playerName, entry.profileImageUrl!])
    )

    const usernameByPlayer = new Map<string, string>()
    for (const { playerName, username } of data.leaderboard) {
      if (username) usernameByPlayer.set(playerName, username)
    }

    const playerIdByName = await this.upsertPlayers(
      drafts.map((draft) => draft.playerName),
      avatarByPlayer,
      usernameByPlayer
    )

    // One lookup per tournament, not per entry: the same cards recur across lists.
    const names = drafts.flatMap((draft) => [
      draft.leaderName,
      draft.baseName,
      ...draft.slots.map((slot) => slot.name),
    ])
    const slugs = drafts.flatMap((draft) => [
      draft.leaderSlug,
      draft.baseSlug,
      ...draft.slots.map((slot) => slot.slug ?? null),
    ])

    const cards = new CardManager()
    const [byName, bySlug] = await Promise.all([
      cards.resolveByName(names),
      cards.resolveBySlug(slugs.filter((slug): slug is string => !!slug)),
    ])

    // Slug first: it identifies a printing, while a name like "Millennium Falcon"
    // matches several cards.
    const card = (name: string, slug?: string | null) =>
      (slug ? bySlug.get(slug) : undefined) ?? byName.get(cardKey(name))

    const cardId = (name: string, slug?: string | null) => card(name, slug)?.id ?? null

    // A list melee rejected keeps a name only if the catalog agrees it is a
    // leader or base (namesArchetype); others keep theirs, resolved or not.
    const archetypeOf = (draft: EntryDraft) => {
      const leader = card(draft.leaderName, draft.leaderSlug)
      const base = card(draft.baseName, draft.baseSlug)
      const keepLeader = namesArchetype(draft.deckState, leader?.type)
      const keepBase = namesArchetype(draft.deckState, base?.type)

      return {
        leaderName: keepLeader ? draft.leaderName : 'Unknown',
        baseName: keepBase ? draft.baseName : 'Unknown',
        leaderCardId: keepLeader ? (leader?.id ?? null) : null,
        baseCardId: keepBase ? (base?.id ?? null) : null,
      }
    }

    const entries = await Entry.createMany(
      drafts.map((draft) => ({
        tournamentId,
        playerId: playerIdByName.get(draft.playerName)!,
        rank: draft.rank,
        ...archetypeOf(draft),
        deckState: draft.deckState,
        decklistUrl: draft.decklistUrl,
      })),
      { client: trx }
    )

    const entryIdByPlayer = new Map<string, number>()
    const slots: {
      entryId: number
      name: string
      quantity: number
      zone: DeckZone
      cardId: number | null
      meleeSlug: string
    }[] = []

    for (const [index, entry] of entries.entries()) {
      const draft = drafts[index]
      entryIdByPlayer.set(draft.playerName, entry.id)

      // Merged, not appended: a list may repeat a card in one zone (two lines of
      // "2 Vader"), and `deck_cards` is unique on (entry, zone, name).
      const bySlot = new Map<string, (typeof slots)[number]>()
      for (const slot of draft.slots) {
        const key = `${slot.zone}|${slot.name}`
        const held = bySlot.get(key)
        if (held) {
          held.quantity += slot.quantity
          continue
        }
        bySlot.set(key, {
          entryId: entry.id,
          name: slot.name,
          quantity: slot.quantity,
          zone: slot.zone,
          cardId: cardId(slot.name, slot.slug),
          // Stored for later re-resolution, which the name alone cannot do reliably.
          meleeSlug: slot.slug ?? '',
        })
      }
      slots.push(...bySlot.values())
    }

    if (slots.length > 0) await DeckCard.createMany(slots, { client: trx })

    return entryIdByPlayer
  }

  private async upsertPlayers(
    names: string[],
    avatarByPlayer: Map<string, string>,
    usernameByPlayer: Map<string, string>
  ): Promise<Map<string, number>> {
    const trx = transactionService.getTransaction()
    const unique = [...new Set(names)]
    if (unique.length === 0) return new Map()

    const hidden = await hiddenAmong(unique)

    // A key is omitted when nothing was found for it, so an update cannot blank
    // what an earlier run stored.
    const players = await Player.updateOrCreateMany(
      ['name'],
      unique
        .filter((name) => !hidden.has(name))
        .map((name) => {
          const profileImageUrl = avatarByPlayer.get(name)
          const username = usernameByPlayer.get(name)
          return {
            name,
            ...(profileImageUrl ? { profileImageUrl } : {}),
            ...(username ? { username } : {}),
          }
        }),
      { client: trx }
    )

    return new Map([...hidden, ...players.map((player) => [player.name, player.id] as const)])
  }

  private buildMatchRows(round: RoundData, entryIdByPlayer: Map<string, number>) {
    const entryId = (name?: string | null) => (name ? (entryIdByPlayer.get(name) ?? null) : null)

    return round.matches.flatMap((match) => {
      const playerWon = match.winner === match.player1.name
      const opponentWon = match.winner === match.player2.name
      const p1 = entryId(match.player1.name)
      const p2 = entryId(match.player2.name)

      return [
        {
          entryId: p1,
          opponentEntryId: p2,
          wins: match.score[playerWon ? 0 : 1],
          losses: match.score[playerWon ? 1 : 0],
          draws: match.score[2],
          original: true,
          winner: playerWon
            ? ('player' as const)
            : opponentWon
              ? ('opponent' as const)
              : ('draw' as const),
        },
        {
          entryId: p2,
          opponentEntryId: p1,
          wins: match.score[opponentWon ? 0 : 1],
          losses: match.score[opponentWon ? 1 : 0],
          draws: match.score[2],
          original: false,
          winner: opponentWon
            ? ('player' as const)
            : playerWon
              ? ('opponent' as const)
              : ('draw' as const),
        },
      ]
    })
  }
}

/** An import never compares records, so it says none: the same decklist is what counts. */
const namedRowOf = (entry: LeaderboardEntry): NamedRow => ({
  name: entry.playerName,
  username: entry.username ?? null,
  rank: entry.rank,
  record: null,
  decklistIds: entry.decklistUrl ? [entry.decklistUrl.split('/').at(-1)!] : [],
})

/** The rounds as pairings of player names; a bye's empty seat is null. */
function pairingsOf(data: ScrapedTournamentData): Pairing<string>[][] {
  const seat = (name: string) => (name && name !== 'BYE' ? name : null)

  return data.rounds.map((round) =>
    round.matches.map((match) => ({
      players: [seat(match.player1.name), seat(match.player2.name)],
      winner: [match.player1.name, match.player2.name].includes(match.winner) ? match.winner : null,
    }))
  )
}

/** The last set of the game among these; the catalog knows the next one months before. */
export const latestOf = (sets: string[]): string | null =>
  [...SET_IN_ORDER].reverse().find((set) => sets.includes(set)) ?? sets.at(-1) ?? null
