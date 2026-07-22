import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type { VineValidator } from '@vinejs/vine'
import type { SchemaTypes } from '@vinejs/vine/types'
import transactionService from '#services/transaction_service'
import type { Filter } from '#managers/filters'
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

  protected filters: Filter<Model>[] = []

  protected query(): Query<Model> {
    const trx = transactionService.getTransaction()
    return this.model.query({ client: trx })
  }

  protected async validateId(id: unknown): Promise<number> {
    const validated = await idParamValidator.validate({ id })
    return validated.id
  }

  async list(params: { page?: number; perPage?: number; [key: string]: unknown } = {}) {
    const { page, perPage, ...filters } = params
    const query = this.filters.reduce((q, filter) => filter(q, filters), this.query())
    return query.paginate(page ?? DEFAULT_PAGE, perPage ?? DEFAULT_PER_PAGE)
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
    const record = await this.get(validId)
    record.merge(data as Partial<InstanceType<Model>>)
    await record.save()
    return record
  }

  async delete(id: number | string) {
    const validId = await this.validateId(id)
    const record = await this.get(validId)
    await record.delete()
    return record
  }
}
