import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type { VineValidator } from '@vinejs/vine'
import type { SchemaTypes } from '@vinejs/vine/types'
import transactionService from '#services/transaction_service'
import { idParamValidator, paginationValidator } from '#validators/common'

export default abstract class BaseManager<
  Model extends LucidModel,
  CreateValidator extends VineValidator<SchemaTypes, any>,
  UpdateValidator extends VineValidator<SchemaTypes, any> = CreateValidator,
> {
  protected abstract model: Model
  protected abstract createValidator: CreateValidator
  protected abstract updateValidator: UpdateValidator

  protected query(): ModelQueryBuilderContract<Model, InstanceType<Model>> {
    const trx = transactionService.getTransaction()
    return this.model.query({ client: trx })
  }

  protected async validateId(id: unknown): Promise<number> {
    const validated = await idParamValidator.validate({ id })
    return validated.id
  }

  async list(params: unknown = {}) {
    const { page, perPage } = await paginationValidator.validate(params)
    return this.query().paginate(page ?? 1, perPage ?? 20)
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
