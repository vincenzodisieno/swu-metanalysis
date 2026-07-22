import type User from '#models/user'
import { USER_READ_FIELDS } from '#models/user'
import { BaseTransformer } from '@adonisjs/core/transformers'
import RoleTransformer from '#transformers/role_transformer'

export default class UserTransformer extends BaseTransformer<User> {
  toObject() {
    return {
      ...this.pick(this.resource, USER_READ_FIELDS),
      roles: RoleTransformer.transform(this.whenLoaded(this.resource.roles)),
    }
  }
}
