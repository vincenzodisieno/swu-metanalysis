import type Permission from '#models/permission'
import { PERMISSION_READ_FIELDS } from '#models/permission'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class PermissionTransformer extends BaseTransformer<Permission> {
  toObject() {
    return this.pick(this.resource, PERMISSION_READ_FIELDS)
  }
}
