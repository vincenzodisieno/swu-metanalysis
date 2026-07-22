import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import type { AccessToken } from '@adonisjs/auth/access_tokens'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Role from '#models/role'
import { TransactionalAccessTokensProvider } from '#services/access_tokens_provider'

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  static accessTokens = new TransactionalAccessTokensProvider({ tokenableModel: User })
  declare currentAccessToken?: AccessToken

  @manyToMany(() => Role, {
    pivotTable: 'role_users',
  })
  declare roles: ManyToMany<typeof Role>

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }

  async loadPermissions() {
    await (this as User).load('roles', (query) => query.preload('permissions'))
    const slugs = new Set<string>()
    for (const role of this.roles) {
      for (const permission of role.permissions) {
        slugs.add(permission.slug)
      }
    }
    return slugs
  }
}

export const USER_READ_FIELDS = [
  'id',
  'fullName',
  'email',
  'createdAt',
  'updatedAt',
  'initials',
] as const
