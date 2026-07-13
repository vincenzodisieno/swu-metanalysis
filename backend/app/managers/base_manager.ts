import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type { VineValidator } from '@vinejs/vine'
import type { SchemaTypes } from '@vinejs/vine/types'
import transactionService from '#services/transaction_service'
import { idParamValidator } from '#validators/common'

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

  /**
   * Every external id (route params, foreign input) passes through here
   * before touching the DB, so a garbage id fails as a 422 instead of an
   * unhandled DB error.
   */
  protected async validateId(id: unknown): Promise<number> {
    const validated = await idParamValidator.validate({ id })
    return validated.id
  }

  async list() {
    return this.query()
  }

  async get(id: number | string) {
    const validId = await this.validateId(id)
    return this.query().where('id', validId).firstOrFail()
  }

  async create(payload: unknown) {
    const data = await this.createValidator.validate(payload)
    const trx = transactionService.getTransaction()
    // Validator output shape isn't statically tied to the model's columns.
    return this.model.create(data as Partial<InstanceType<Model>>, { client: trx })
  }

  async update(id: number | string, payload: unknown) {
    const validId = await this.validateId(id)
    // Passed as meta so update validators can exclude the current
    // record from their own "unique" checks (e.g. email).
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
