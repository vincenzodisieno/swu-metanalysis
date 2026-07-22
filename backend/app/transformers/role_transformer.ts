import type Role from '#models/role'
import { ROLE_READ_FIELDS } from '#models/role'
import { BaseTransformer } from '@adonisjs/core/transformers'
import PermissionTransformer from '#transformers/permission_transformer'

export default class RoleTransformer extends BaseTransformer<Role> {
  toObject() {
    return {
      ...this.pick(this.resource, ROLE_READ_FIELDS),
      permissions: PermissionTransformer.transform(this.whenLoaded(this.resource.permissions)),
    }
  }
}
