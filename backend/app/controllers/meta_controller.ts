import { Exception } from '@adonisjs/core/exceptions'
import MetaManager from '#managers/meta_manager'
import DeckSuggestionManager from '#managers/deck_suggestion_manager'
import FieldManager from '#managers/field_manager'
import PracticeManager from '#managers/practice_manager'
import { parseKarabastStats } from '#constants/karabast'
import {
  cardHighlightsValidator,
  cardMetaValidator,
  coverageValidator,
  deckCardsValidator,
  deckMatchupsValidator,
  deckScoresValidator,
  fieldDeckValidator,
  fieldValidator,
  practiceValidator,
  deckSuggestionValidator,
  deckTrendValidator,
  matchupsValidator,
  compareScopesValidator,
  splitValidator,
} from '#validators/meta'
import { decodeListQuery, LIST_QUERY_PARAM } from '#constants/list_query'
import type { HttpContext } from '@adonisjs/core/http'

export default class MetaController {
  async deckScores({ request }: HttpContext) {
    const params = await request.validateUsing(deckScoresValidator)
    const manager = new MetaManager()

    return {
      data: await manager.getDeckScores(
        decodeListQuery(params[LIST_QUERY_PARAM]).filters,
        params.dimension
      ),
    }
  }

  /**
   * What the archive holds for the scope on screen, and what it is missing.
   *
   * Its own request rather than a field on every report: the answer is the same
   * for the whole page whatever it is showing, and it changes only when the
   * filters do.
   */
  async coverage({ request }: HttpContext) {
    const params = await request.validateUsing(coverageValidator)
    const manager = new MetaManager()

    return { data: await manager.getCoverage(decodeListQuery(params[LIST_QUERY_PARAM]).filters) }
  }

  async matchups({ request }: HttpContext) {
    const params = await request.validateUsing(matchupsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getMatchups(params.limit ?? null, filters, params.dimension) }
  }

  async deckMatchups({ request }: HttpContext) {
    const params = await request.validateUsing(deckMatchupsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getDeckMatchups(params.leader, params.base, filters) }
  }

  async deckPilots({ request }: HttpContext) {
    const params = await request.validateUsing(deckMatchupsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getArchetypePilots(params.leader, params.base, filters) }
  }

  async field({ request }: HttpContext) {
    const params = await request.validateUsing(fieldValidator)
    const manager = new FieldManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    const spec = await manager.parse(params.field)

    return { data: await manager.report(filters, spec, params.fieldCountry ?? null) }
  }

  async practice({ request }: HttpContext) {
    const params = await request.validateUsing(practiceValidator)
    const parsed = parseKarabastStats(params.csv)
    if (!parsed.ok) {
      throw new Exception(
        parsed.reason === 'empty' ? 'The export is empty' : 'The export could not be read',
        {
          status: 422,
          code: parsed.reason === 'empty' ? 'E_PRACTICE_EMPTY' : 'E_PRACTICE_UNREADABLE',
        }
      )
    }
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters
    const spec = await new FieldManager().parse(params.field)
    const deck = params.leader && params.base ? { leader: params.leader, base: params.base } : null

    return {
      data: await new PracticeManager().report(
        filters,
        spec,
        params.fieldCountry ?? null,
        parsed.records,
        deck
      ),
    }
  }

  async fieldDeck({ request }: HttpContext) {
    const params = await request.validateUsing(fieldDeckValidator)
    const manager = new FieldManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters
    const spec = await manager.parse(params.field)

    return {
      data: await manager.deck(
        filters,
        spec,
        params.leader,
        params.base,
        params.fieldCountry ?? null
      ),
    }
  }

  async cardMeta({ request }: HttpContext) {
    const params = await request.validateUsing(cardMetaValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getCardMeta(params.cardId, filters) }
  }

  async cardHighlights({ request }: HttpContext) {
    const params = await request.validateUsing(cardHighlightsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getCardHighlights(filters, params.limit) }
  }

  /** Two scopes side by side; see MetaManager.compareScopes. */
  async compare({ request }: HttpContext) {
    const params = await request.validateUsing(compareScopesValidator)
    const manager = new MetaManager()

    return {
      data: await manager.compareScopes(
        decodeListQuery(params[LIST_QUERY_PARAM]).filters,
        decodeListQuery(params.qb).filters,
        params.dimension
      ),
    }
  }

  /** The field cut in two; see MetaManager.getSplit. */
  async split({ request }: HttpContext) {
    const params = await request.validateUsing(splitValidator)
    const manager = new MetaManager()

    return {
      data: await manager.getSplit(decodeListQuery(params[LIST_QUERY_PARAM]).filters, params.cut),
    }
  }

  async deckTrend({ request }: HttpContext) {
    const params = await request.validateUsing(deckTrendValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    return { data: await manager.getDeckTrend(filters, params.bucket, params.limit ?? null) }
  }

  /** A fifty and a ten read off the archetype's own results; see suggestDeck. */
  async deckSuggestion({ request }: HttpContext) {
    const params = await request.validateUsing(deckSuggestionValidator)
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters
    return { data: await new DeckSuggestionManager().suggest(params.leader, params.base, filters) }
  }

  async deckCards({ request }: HttpContext) {
    const params = await request.validateUsing(deckCardsValidator)
    const manager = new MetaManager()
    const filters = decodeListQuery(params[LIST_QUERY_PARAM]).filters

    const opponent =
      params.oppLeader && params.oppBase ? { leader: params.oppLeader, base: params.oppBase } : null

    return {
      data: await manager.getDeckCards(params.leader, params.base, filters, opponent, {
        excludeEntry: params.excludeEntry ?? null,
      }),
    }
  }
}
