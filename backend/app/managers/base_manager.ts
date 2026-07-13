import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type { VineValidator } from '@vinejs/vine'
import type { SchemaTypes } from '@vinejs/vine/types'
import transactionService from '#services/transaction_service'

/**
 * Generic CRUD manager all resource managers extend. Controllers should
 * only ever call manager methods, never touch models or validators
 * directly, so business logic stays out of controllers.
 *
 * Subclasses declare their model + validators as class fields:
 *
 *   export default class UserManager extends BaseManager<
 *     typeof User,
 *     typeof createUserValidator,
 *     typeof updateUserValidator
 *   > {
 *     protected model = User
 *     protected createValidator = createUserValidator
 *     protected updateValidator = updateUserValidator
 *   }
 */
export default abstract class BaseManager<
  Model extends LucidModel,
  CreateValidator extends VineValidator<SchemaTypes, any>,
  UpdateValidator extends VineValidator<SchemaTypes, any> = CreateValidator,
> {
  protected abstract model: Model
  protected abstract createValidator: CreateValidator
  protected abstract updateValidator: UpdateValidator

  /**
   * Overridable base query. Subclasses can extend this to add default
   * preloads or scopes (e.g. excluding soft-deleted rows) without
   * touching get/update/delete.
   */
  protected query(): ModelQueryBuilderContract<Model, InstanceType<Model>> {
    const trx = transactionService.getTransaction()
    return this.model.query({ client: trx })
  }

  async list() {
    return this.query()
  }

  async get(id: number | string) {
    return this.query().where('id', id).firstOrFail()
  }

  async create(payload: unknown) {
    const data = await this.createValidator.validate(payload)
    const trx = transactionService.getTransaction()
    // Validator output shape isn't statically tied to the model's columns.
    return this.model.create(data as Partial<InstanceType<Model>>, { client: trx })
  }

  async update(id: number | string, payload: unknown) {
    // Passed as meta so update validators can exclude the current
    // record from their own "unique" checks (e.g. email).
    const data = await this.updateValidator.validate(payload, { meta: { id } })
    const trx = transactionService.getTransaction()
    const record = await this.get(id)
    record.merge(data as Partial<InstanceType<Model>>)
    await record.useTransaction(trx).save()
    return record
  }

  async delete(id: number | string) {
    const trx = transactionService.getTransaction()
    const record = await this.get(id)
    await record.useTransaction(trx).delete()
    return record
  }
}
