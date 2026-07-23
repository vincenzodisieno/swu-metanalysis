import type { LucidModel } from '@adonisjs/lucid/types/model'
import type { VineValidator } from '@vinejs/vine'
import type { SchemaTypes } from '@vinejs/vine/types'
import transactionService from '#services/transaction_service'
import ReadManager from '#managers/read_manager'

export default abstract class BaseManager<
  Model extends LucidModel,
  CreateValidator extends VineValidator<SchemaTypes, any>,
  UpdateValidator extends VineValidator<SchemaTypes, any> = CreateValidator,
> extends ReadManager<Model> {
  protected abstract createValidator: CreateValidator
  protected abstract updateValidator: UpdateValidator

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
    const record = await this.query('update').where('id', validId).firstOrFail()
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
