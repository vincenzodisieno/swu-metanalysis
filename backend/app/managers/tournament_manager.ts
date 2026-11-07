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
import { FORMATS } from '#constants/tournaments'
import { bracketRanks } from '#constants/bracket'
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
import Player from '#models/player'
import CardManager from '#managers/card_manager'
import { cardKey } from '#constants/cards'
import { namesArchetype, type DeckState, type DeckZone } from '#constants/matches'
import type { ScrapedTournamentData, RoundData, PlayerData } from '#managers/scraper_manager'

/** What one player brought to one tournament, gathered from every source. */
type EntryDraft = {
  playerName: string
  rank: number | null
  leaderName: string
  baseName: string
  /** How melee linked the two, where it did. See meleeSlug. */
  leaderSlug: string | null
  baseSlug: string | null
  decklistUrl: string | null
  /** What the decklist page said about itself; see DeckState. */
  deckState: DeckState
  slots: { name: string; quantity: number; zone: DeckZone; slug?: string | null }[]
}

/** One country, one venue, one announced event: the three rows of "where". */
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

  /*
   * Qualified with the table name because preload() joins nothing but does
   * `select tournaments.*`, and an unqualified `set` or `type` would be
   * ambiguous the moment a join is added.
   */
  protected modifiers: ModifierMap = {
    format: { column: 'tournaments.format', operators: ['eq', 'in'], sortable: true },
    // So the organizer page can reuse the tournament list rather than grow a
    // list endpoint of its own.
    organizerId: { column: 'tournaments.organizer_id', operators: ['eq'], sortable: false },
    country: {
      column: 'tournaments.country',
      operators: ['eq', 'in', 'contains'],
      sortable: true,
    },
    set: { column: 'tournaments.set', operators: ['eq', 'in'], sortable: true },
    type: { column: 'tournaments.type', operators: ['eq', 'in', 'contains'], sortable: true },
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

  /** Newest first: a results table is read from the most recent event back. */
  protected defaultSort: ListSort[] = [{ field: 'date', direction: 'desc' }]

  /**
   * The values the filter bar offers, taken from the data rather than from a
   * list kept by hand - a country or a set only becomes a choice once an event
   * has been imported under it.
   *
   * `latestSet` is the newest set in release order that any tournament actually
   * used, which is what the data pages narrow to by default: a meta table
   * averaged over every set that ever existed describes no format anyone plays.
   */
  /**
   * Where the game is actually played, past and announced.
   *
   * The archive knows every venue that has ever run an event and the calendar
   * knows what is coming, and neither was reachable by anyone asking the only
   * question a new player has: is there anything near me. So: one row per
   * country with what it has run, one row per venue inside it, and the
   * announced events attached to the country they will be held in.
   *
   * Venue and city are not matched across the two halves on purpose. The
   * archive stores a venue as melee prints it ("FFG Dallas Fort Worth, USA")
   * and the calendar stores a city on its own ("Dallas"), and a join that
   * guesses which of those are the same place would be wrong often enough to
   * be worse than not joining at all. Country is the one key both agree on.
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

    /* Only what has not happened yet: a calendar entry for last month is a
       tournament, and the archive already has it. */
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

    // Ranked types only, lowest first: the "and above" filter offers a tier,
    // and a type nobody has placed on the ladder is not one.
    const levels = await trx.rawQuery<{ rows: { type: string; rank: number }[] }>(
      `select type, rank from event_levels order by rank, type`
    )

    const sets = of('set')
    const latestSet =
      [...SET_IN_ORDER].reverse().find((set) => sets.includes(set)) ?? sets.at(-1) ?? null

    return {
      formats: [...FORMATS],
      sets: [...sets].sort(
        (a, b) => SET_IN_ORDER.indexOf(a as SwuSet) - SET_IN_ORDER.indexOf(b as SwuSet)
      ),
      countries: of('country'),
      types: of('type'),
      levels: levels.rows,
      latestSet,
      // Answered here rather than from a page of its own: the filter bar asks
      // for its values once per session, and a period is one of those values.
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
     * Who won, when the standings say so.
     *
     * A correlated subquery rather than a preloaded relation: the list is the
     * page that asks for fifty tournaments at a time, and loading an entry
     * apiece to read one row from it is fifty joins for four fields. The same
     * shape `missingDecks` above already uses.
     *
     * `rank = 1` and nothing else, so an event whose standings were never
     * imported answers null instead of guessing from the round table - which is
     * the difference between "nobody has won yet" and "we do not know". And only
     * once melee has closed every round: before that, first is whoever leads
     * the round being played.
     *
     * The labels come from the same helpers every other page formats an
     * archetype with, so the winner here reads exactly as it does on the meta
     * table rather than nearly.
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
      // Who ran it, so the page can point at them: reaching an organizer from a
      // result is the common direction, and looking one up by name is not.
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

    /*
     * The organizer is upserted before the tournament so the row can point at
     * it, and their contact block is refreshed on every sighting: a shop that
     * changes its address publishes the new one in the same place.
     *
     * A tournament whose page named no organization keeps whatever it had, which
     * matters on a re-import: melee occasionally answers a page without the link,
     * and clearing the association over one bad read would lose a fact nobody
     * can recover from the tournament alone.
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
        date: DateTime.fromFormat(data.tournament.date, 'yyyy-MM-dd'),
        ...(organizer ? { organizerId: organizer.id } : {}),
      },
      { client: trx }
    )

    // Entries cascade into their deck cards, and rounds into their matches, so
    // a re-import rebuilds rather than merges: a decklist edited on melee
    // between two runs must not leave the cards it dropped behind.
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
   * One entry per player, merged from the two places a player shows up: the
   * standings, which carry the rank and usually the decklist, and the pairings,
   * which are the only source for a player who dropped before the final table.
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
      // A published list is the authoritative spelling; a pairing row only
      // knows what the standings told it.
      if (decklist?.leader && decklist.leader !== 'Unknown') {
        draft.leaderName = decklist.leader
        draft.leaderSlug = decklist.leaderSlug ?? null
      } else if (draft.leaderName === 'Unknown' && player.leader) draft.leaderName = player.leader

      if (decklist?.base && decklist.base !== 'Unknown') {
        draft.baseName = decklist.base
        draft.baseSlug = decklist.baseSlug ?? null
      } else if (draft.baseName === 'Unknown' && player.base) draft.baseName = player.base

      // The worst verdict any page gave for this player wins: a pairing row
      // carries no list, and a list read once does not become absent later.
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

    const seat = (name: string) => (name && name !== 'BYE' ? name : null)
    const finished = bracketRanks(
      data.rounds.map((round) =>
        round.matches.map((match) => ({
          players: [seat(match.player1.name), seat(match.player2.name)] as [
            string | null,
            string | null,
          ],
          winner: [match.player1.name, match.player2.name].includes(match.winner)
            ? match.winner
            : null,
        }))
      ),
      (name) => drafts.get(name)?.rank ?? null
    )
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
     * A Limited event has no list to record.
     *
     * What melee publishes for a sealed or drafted event is the pool a player
     * opened, not a deck they chose, and it is wrong often enough that the few
     * entries carrying any - three in a hundred - buy nothing and leak into
     * every archetype count. Blanked to the 'Unknown' pair rather than skipped,
     * because that is what the meta queries already read as "no archetype": see
     * KNOWN in meta_manager.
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

    // Avatars only ever come off the standings, which is also the only place a
    // melee username appears; a player seen just in the pairings keeps whatever
    // avatar a previous import already found for them.
    const avatarByPlayer = new Map(
      data.leaderboard
        .filter((entry) => entry.profileImageUrl)
        .map((entry) => [entry.playerName, entry.profileImageUrl!])
    )

    const playerIdByName = await this.upsertPlayers(
      drafts.map((draft) => draft.playerName),
      avatarByPlayer
    )

    // One resolve for the whole tournament: the same forty cards recur across
    // every list in it, and a per-entry lookup would repeat the query once per
    // player.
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

    /*
     * The slug first, because it identifies a printing where a name only
     * describes one: melee had already chosen between the five cards called
     * Millennium Falcon when it rendered the page, and the name it printed
     * beside the link cannot tell them apart.
     */
    const card = (name: string, slug?: string | null) =>
      (slug ? bySlug.get(slug) : undefined) ?? byName.get(cardKey(name))

    const cardId = (name: string, slug?: string | null) => card(name, slug)?.id ?? null

    /*
     * A list melee rejects keeps its names only where the catalog agrees they
     * are a leader and a base; see namesArchetype. Everything else keeps
     * whatever it was given, resolved or not.
     */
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

      /*
       * Merged by slot, not appended.
       *
       * A decklist occasionally names the same card twice in the same zhttps://melee.gg/Tournament/View/376824,https://melee.gg/Tournament/View/377154one -
       * two lines of "2 Vader" instead of one of four - and `deck_cards` is
       * unique on (entry, zone, name), so the second row broke the insert and
       * took the whole tournament down with it. The copies are added together,
       * which is what the two lines meant.
       */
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
          // Kept, not only used: a later pass over the archive cannot tell five
          // Millennium Falcons apart from the name, and melee already did.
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
    avatarByPlayer: Map<string, string> = new Map()
  ): Promise<Map<string, number>> {
    const trx = transactionService.getTransaction()
    const unique = [...new Set(names)]
    if (unique.length === 0) return new Map()

    // One statement rather than one per name: a 500-player event was 500
    // sequential round-trips inside the tournament's transaction.
    // The avatar key is left off entirely when this run found none, so an update
    // cannot blank out one an earlier run did find.
    const players = await Player.updateOrCreateMany(
      ['name'],
      unique.map((name) => {
        const profileImageUrl = avatarByPlayer.get(name)
        return profileImageUrl ? { name, profileImageUrl } : { name }
      }),
      { client: trx }
    )

    return new Map(players.map((player) => [player.name, player.id]))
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
