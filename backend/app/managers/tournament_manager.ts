import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import Tournament from '#models/tournament'
import ReadManager, { type QueryContext } from '#managers/read_manager'
import { equals, search } from '#managers/filters'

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
      query.preload('rounds', (roundsQuery) => roundsQuery.preload('matches'))
    }
    return query
  }
}
