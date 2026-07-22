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

  protected relations: Record<string, string> = {}

  protected query(): Query<Model> {
    const trx = transactionService.getTransaction()
    return this.preload(this.model.query({ client: trx }))
  }

  protected preload(query: Query<Model>): Query<Model> {
    for (const relation of Object.values(this.relations)) {
      query.preload(relation as never)
    }
    return query
  }

  private splitRelations(data: Record<string, unknown>) {
    const attributes: Record<string, unknown> = {}
    const relations: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(data)) {
      if (key in this.relations) relations[key] = value
      else attributes[key] = value
    }
    return { attributes, relations }
  }

  private async syncRelations(record: InstanceType<Model>, relations: Record<string, unknown>) {
    for (const [key, relation] of Object.entries(this.relations)) {
      const ids = relations[key]
      if (ids === undefined) continue
      await (record as any).related(relation).sync(ids)
    }
  }

  private async loadRelations(record: InstanceType<Model>) {
    for (const relation of Object.values(this.relations)) {
      await (record as any).load(relation)
    }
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
    const { attributes, relations } = this.splitRelations(data as Record<string, unknown>)
    const trx = transactionService.getTransaction()
    const record = await this.model.create(attributes as Partial<InstanceType<Model>>, {
      client: trx,
    })
    await this.syncRelations(record, relations)
    await this.loadRelations(record)
    return record
  }

  async update(id: number | string, payload: unknown) {
    const validId = await this.validateId(id)
    const data = await this.updateValidator.validate(payload, { meta: { id: validId } })
    const { attributes, relations } = this.splitRelations(data as Record<string, unknown>)
    const record = await this.get(validId)
    record.merge(attributes as Partial<InstanceType<Model>>)
    await record.save()
    await this.syncRelations(record, relations)
    await this.loadRelations(record)
    return record
  }

  async delete(id: number | string) {
    const validId = await this.validateId(id)
    const record = await this.get(validId)
    await record.delete()
    return record
  }
}
