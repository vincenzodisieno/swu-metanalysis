import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import transactionService from '#services/transaction_service'
import type { Filter } from '#managers/filters'
import { idParamValidator } from '#validators/common'
import { DEFAULT_PAGE, DEFAULT_PER_PAGE } from '#constants/pagination'

type Query<Model extends LucidModel> = ModelQueryBuilderContract<Model, InstanceType<Model>>

export type QueryContext = 'list' | 'get' | 'update'

export default abstract class ReadManager<Model extends LucidModel> {
  protected abstract model: Model

  protected filters: Filter<Model>[] = []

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

  async list(params: { page?: number; perPage?: number; [key: string]: unknown } = {}) {
    const { page, perPage, ...filters } = params
    const query = this.filters.reduce((q, filter) => filter(q, filters), this.query('list'))
    return query.paginate(page ?? DEFAULT_PAGE, perPage ?? DEFAULT_PER_PAGE)
  }

  async get(id: number | string) {
    const validId = await this.validateId(id)
    return this.query('get').where('id', validId).firstOrFail()
  }
}
