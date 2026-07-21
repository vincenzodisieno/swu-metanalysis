import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type { VineValidator } from '@vinejs/vine'
import type { SchemaTypes } from '@vinejs/vine/types'
import transactionService from '#services/transaction_service'
import { idParamValidator } from '#validators/common'
import { DEFAULT_PAGE, DEFAULT_PER_PAGE } from '#constants/pagination'

type Query<Model extends LucidModel> = ModelQueryBuilderContract<Model, InstanceType<Model>>

export default abstract class BaseManager<
  Model extends LucidModel,
  CreateValidator extends VineValidator<SchemaTypes, any>,
  UpdateValidator extends VineValidator<SchemaTypes, any> = CreateValidator,
> {
  protected abstract model: Model
  protected abstract createValidator: CreateValidator
  protected abstract updateValidator: UpdateValidator

  protected query(): Query<Model> {
    const trx = transactionService.getTransaction()
    return this.model.query({ client: trx })
  }

  protected async validateId(id: unknown): Promise<number> {
    const validated = await idParamValidator.validate({ id })
    return validated.id
  }

  /**
   * `params` is expected to already be validated by the controller (via a
   * per-resource list validator combining pagination + filter fields), not
   * raw request input - list() only shapes it into a paginated query.
   */
  async list(params: { page?: number; perPage?: number; [key: string]: unknown } = {}) {
    const { page, perPage, ...filters } = params
    const query = this.applyFilters(this.query(), filters)
    return query.paginate(page ?? DEFAULT_PAGE, perPage ?? DEFAULT_PER_PAGE)
  }

  /**
   * Override to apply resource-specific filters (search, status, etc).
   * `filters` holds whatever the subclass's list validator produced, minus
   * page/perPage. Not async: Lucid query builders are thenable, so an
   * `async` method returning one would have its return type collapse to
   * the resolved rows instead of the builder.
   */
  protected applyFilters(query: Query<Model>, _filters: Record<string, unknown>): Query<Model> {
    return query
  }

  async get(id: number | string) {
    const validId = await this.validateId(id)
    return this.query().where('id', validId).firstOrFail()
  }

  async create(payload: unknown) {
    const data = await this.createValidator.validate(payload)
    const trx = transactionService.getTransaction()
    return this.model.create(data as Partial<InstanceType<Model>>, { client: trx })
  }

  async update(id: number | string, payload: unknown) {
    const validId = await this.validateId(id)
    const data = await this.updateValidator.validate(payload, { meta: { id: validId } })
    const trx = transactionService.getTransaction()
    const record = await this.get(validId)
    record.merge(data as Partial<InstanceType<Model>>)
    await record.useTransaction(trx).save()
    return record
  }

  async delete(id: number | string) {
    const validId = await this.validateId(id)
    const trx = transactionService.getTransaction()
    const record = await this.get(validId)
    await record.useTransaction(trx).delete()
    return record
  }
}
