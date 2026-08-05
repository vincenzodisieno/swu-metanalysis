import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import transactionService from '#services/transaction_service'
import type { Filter } from '#managers/filters'
import { applyListQuery, type ModifierMap } from '#managers/modifiers'
import { idParamValidator } from '#validators/common'
import { DEFAULT_PAGE, DEFAULT_PER_PAGE } from '#constants/pagination'
import { decodeListQuery, LIST_QUERY_PARAM, type ListSort } from '#constants/list_query'

type Query<Model extends LucidModel> = ModelQueryBuilderContract<Model, InstanceType<Model>>

export type QueryContext = 'list' | 'get' | 'update'

export default abstract class ReadManager<Model extends LucidModel> {
  protected abstract model: Model

  protected filters: Filter<Model>[] = []

  /**
   * Which fields the list may be narrowed and ordered by, from the filter bar.
   *
   * Distinct from `filters` above, which backs the fixed query parameters the
   * Autocomplete pickers use. This is the open-ended one: the page describes
   * what it offers, the map decides what the database will answer to.
   */
  protected modifiers: ModifierMap = {}

  /** Order when the request asks for none. */
  protected defaultSort: ListSort[] = []

  protected relations: Record<string, string> = {}

  protected query(context: QueryContext): Query<Model> {
    const trx = transactionService.getTransaction()
    return this.preload(this.model.query({ client: trx }), context)
  }

  protected preload(query: Query<Model>, _context: QueryContext): Query<Model> {
    for (const relation of Object.values(this.relations)) {
      query.preload(relation as never)
    }
    return query
  }

  protected async validateId(id: unknown): Promise<number> {
    const validated = await idParamValidator.validate({ id })
    return validated.id
  }

  /**
   * `q` is the encoded ListQuery, decoded here rather than in every controller:
   * the parameter means the same thing on every list, so one list validator
   * field and one line here is the whole of it.
   */
  async list(
    params: {
      page?: number
      perPage?: number
      [LIST_QUERY_PARAM]?: string
      [key: string]: unknown
    } = {}
  ) {
    const { page, perPage, [LIST_QUERY_PARAM]: encoded, ...filters } = params
    const query = this.filters.reduce((f, filter) => filter(f, filters), this.query('list'))
    applyListQuery(query, decodeListQuery(encoded), this.modifiers, this.defaultSort)
    return query.paginate(page ?? DEFAULT_PAGE, perPage ?? DEFAULT_PER_PAGE)
  }

  async get(id: number | string) {
    const validId = await this.validateId(id)
    return this.query('get').where('id', validId).firstOrFail()
  }
}
