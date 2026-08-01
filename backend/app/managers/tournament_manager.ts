import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { DateTime } from 'luxon'
import Tournament from '#models/tournament'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { equals, search } from '#managers/filters'
import transactionService from '#services/transaction_service'
import Deck from '#models/deck'
import { BASE_ARCHETYPE_MAP, type BaseArchetype } from '#constants/star_wars'
import type { ScrapedTournamentData, RoundData, PlayerData } from '#managers/scraper_manager'

export default class TournamentManager extends ReadManager<typeof Tournament> {
  protected model = Tournament
  protected filters = [
    equals<typeof Tournament>('format'),
    equals<typeof Tournament>('country'),
    equals<typeof Tournament>('type'),
    equals<typeof Tournament>('set'),
    search<typeof Tournament>(['type', 'location', 'country', 'set']),
  ]

  protected preload(
    query: ModelQueryBuilderContract<typeof Tournament, Tournament>,
    context: QueryContext
  ) {
    super.preload(query, context)
    if (context === 'get') {
      query.preload('rounds', (roundsQuery) =>
        roundsQuery.preload('matches', (matchesQuery) =>
          matchesQuery.where('original', true).preload('playerDeck').preload('opponentDeck')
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

    for (const roundData of data.rounds) {
      const round = await tournament
        .related('rounds')
        .create({ name: roundData.roundName }, { client: trx })
      await round
        .related('matches')
        .createMany(this.buildMatchRows(roundData, deckIdByUrl), { client: trx })
    }

    return tournament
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
          base: player.decklistData?.base ?? this.baseArchetype(player.base),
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

  private buildMatchRows(round: RoundData, deckIdByUrl: Map<string, number>) {
    const deckId = (url?: string | null) => (url ? (deckIdByUrl.get(url) ?? null) : null)

    return round.matches.flatMap((match) => {
      const playerWon = match.winner === match.player1.name
      const opponentWon = match.winner === match.player2.name
      const p1DeckId = deckId(match.player1.decklistUrl)
      const p2DeckId = deckId(match.player2.decklistUrl)

      return [
        {
          playerName: match.player1.name,
          playerLeader: match.player1.leader,
          playerBase: this.baseArchetype(match.player1.base),
          playerDeckId: p1DeckId,
          opponentName: match.player2.name,
          opponentLeader: match.player2.leader,
          opponentBase: this.baseArchetype(match.player2.base),
          opponentDeckId: p2DeckId,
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
          playerName: match.player2.name,
          playerLeader: match.player2.leader,
          playerBase: this.baseArchetype(match.player2.base),
          playerDeckId: p2DeckId,
          opponentName: match.player1.name,
          opponentLeader: match.player1.leader,
          opponentBase: this.baseArchetype(match.player1.base),
          opponentDeckId: p1DeckId,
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
