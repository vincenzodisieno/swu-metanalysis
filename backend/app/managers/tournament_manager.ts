import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Tournament from '#models/tournament'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { atLeast, equals, flag, search } from '#managers/filters'
import transactionService from '#services/transaction_service'
import Deck from '#models/deck'
import Player from '#models/player'
import { BASE_ARCHETYPE_MAP, type BaseArchetype } from '#constants/star_wars'
import type { ScrapedTournamentData, RoundData, PlayerData } from '#managers/scraper_manager'

export default class TournamentManager extends ReadManager<typeof Tournament> {
  protected model = Tournament
  protected filters = [
    equals<typeof Tournament>('format'),
    equals<typeof Tournament>('country'),
    equals<typeof Tournament>('type'),
    equals<typeof Tournament>('set'),
    atLeast<typeof Tournament>('minPlayers', 'tournaments.players'),
    /*
     * Events where every played deck was published. Repeats the missingDecks
     * subquery rather than aliasing it: a select alias is not addressable from
     * where in Postgres.
     */
    flag<typeof Tournament>('completeDecks', (query) =>
      query.whereRaw(
        `tournaments.players <= (
           select count(distinct m.player_id)
           from matches m
           join rounds r on m.round_id = r.id
           join decks d on m.player_deck_id = d.id
           where r.tournament_id = tournaments.id
             and m.original = true
             and jsonb_array_length(d.main_deck) > 0
         )`
      )
    ),
    search<typeof Tournament>(['type', 'location', 'country', 'set']),
  ]

  protected preload(
    query: ModelQueryBuilderContract<typeof Tournament, Tournament>,
    context: QueryContext
  ) {
    super.preload(query, context)

    query.select('tournaments.*').select(
      db.raw(
        `greatest(tournaments.players - (
          select count(distinct m.player_id)
          from matches m
          join rounds r on m.round_id = r.id
          join decks d on m.player_deck_id = d.id
          where r.tournament_id = tournaments.id
            and m.original = true
            and jsonb_array_length(d.main_deck) > 0
        ), 0) as "missingDecks"`
      )
    )

    if (context === 'get') {
      query.preload('rounds', (roundsQuery) =>
        roundsQuery.preload('matches', (matchesQuery) =>
          matchesQuery
            .where('original', true)
            .preload('playerDeck')
            .preload('opponentDeck')
            .preload('player')
            .preload('opponentPlayer')
        )
      )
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
        date: DateTime.fromFormat(data.tournament.date, 'yyyy-MM-dd'),
        leaderboard: data.leaderboard,
      },
      { client: trx }
    )

    await tournament.useTransaction(trx).related('rounds').query().delete()

    const deckIdByUrl = await this.upsertDecks(data)
    const playerIdByName = await this.upsertPlayers(data)

    for (const roundData of data.rounds) {
      const round = await tournament
        .related('rounds')
        .create({ name: roundData.roundName }, { client: trx })
      await round
        .related('matches')
        .createMany(this.buildMatchRows(roundData, deckIdByUrl, playerIdByName), { client: trx })
    }

    return tournament
  }

  private async upsertPlayers(data: ScrapedTournamentData): Promise<Map<string, number>> {
    const trx = transactionService.getTransaction()
    const names = new Set<string>()

    for (const round of data.rounds) {
      for (const match of round.matches) {
        for (const name of [match.player1.name, match.player2.name]) {
          if (name && name !== 'BYE') names.add(name)
        }
      }
    }

    const playerIdByName = new Map<string, number>()
    for (const name of names) {
      const player = await Player.updateOrCreate({ name }, { name }, { client: trx })
      playerIdByName.set(name, player.id)
    }

    return playerIdByName
  }

  private async upsertDecks(data: ScrapedTournamentData): Promise<Map<string, number>> {
    const trx = transactionService.getTransaction()
    const byUrl = new Map<string, PlayerData>()

    for (const round of data.rounds) {
      for (const player of [
        ...round.matches.map((m) => m.player1),
        ...round.matches.map((m) => m.player2),
      ]) {
        if (player.decklistUrl && !byUrl.has(player.decklistUrl)) {
          byUrl.set(player.decklistUrl, player)
        }
      }
    }

    const deckIdByUrl = new Map<string, number>()
    for (const [url, player] of byUrl) {
      const deck = await Deck.updateOrCreate(
        { url },
        {
          url,
          leader: player.decklistData?.leader ?? player.leader,
          // 'Unknown' is what BASE_ARCHETYPE_MAP yields when it does not
          // recognise the decklist's base, so ?? would keep it: the string is
          // not nullish. The standings row carries its own base and is often
          // the one that parsed, so prefer it over a known-failed lookup.
          base:
            player.decklistData?.base && player.decklistData.base !== 'Unknown'
              ? player.decklistData.base
              : this.baseArchetype(player.base),
          mainDeck: player.decklistData?.mainDeck ?? [],
          sideboard: player.decklistData?.sideboard ?? [],
        },
        { client: trx }
      )
      deckIdByUrl.set(url, deck.id)
    }

    return deckIdByUrl
  }

  private baseArchetype(name: string): BaseArchetype {
    return BASE_ARCHETYPE_MAP[name.trim()] ?? 'Unknown'
  }

  private buildMatchRows(
    round: RoundData,
    deckIdByUrl: Map<string, number>,
    playerIdByName: Map<string, number>
  ) {
    const deckId = (url?: string | null) => (url ? (deckIdByUrl.get(url) ?? null) : null)
    const playerId = (name?: string | null) => (name ? (playerIdByName.get(name) ?? null) : null)

    return round.matches.flatMap((match) => {
      const playerWon = match.winner === match.player1.name
      const opponentWon = match.winner === match.player2.name
      const p1DeckId = deckId(match.player1.decklistUrl)
      const p2DeckId = deckId(match.player2.decklistUrl)
      const p1Id = playerId(match.player1.name)
      const p2Id = playerId(match.player2.name)

      return [
        {
          playerLeader: match.player1.leader,
          playerBase: this.baseArchetype(match.player1.base),
          playerDeckId: p1DeckId,
          playerId: p1Id,
          opponentLeader: match.player2.leader,
          opponentBase: this.baseArchetype(match.player2.base),
          opponentDeckId: p2DeckId,
          opponentPlayerId: p2Id,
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
          playerLeader: match.player2.leader,
          playerBase: this.baseArchetype(match.player2.base),
          playerDeckId: p2DeckId,
          playerId: p2Id,
          opponentLeader: match.player1.leader,
          opponentBase: this.baseArchetype(match.player1.base),
          opponentDeckId: p1DeckId,
          opponentPlayerId: p1Id,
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
