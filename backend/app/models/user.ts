import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { type AccessToken, DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Role from '#models/role'

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  static accessTokens = DbAccessTokensProvider.forModel(User)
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

  async hasPermission(slug: string) {
    const slugs = await this.loadPermissions()
    return slugs.has(slug)
  }

  async hasRole(slug: string) {
    await (this as User).load('roles')
    return this.roles.some((role) => role.slug === slug)
  }
}

/**
 * Fields a client must send to create/update a user. Single source of
 * truth for UserCreateInput/UserUpdateInput below and for UserManager.
 */
export const USER_CREATE_FIELDS = ['fullName', 'email', 'password'] as const

/**
 * Fields exposed to clients. Single source of truth for UserRead below
 * and for UserTransformer#toObject - never hardcode this key list elsewhere.
 */
export const USER_READ_FIELDS = [
  'id',
  'fullName',
  'email',
  'createdAt',
  'updatedAt',
  'initials',
] as const

export type UserCreateInput = Pick<User, (typeof USER_CREATE_FIELDS)[number]>
export type UserUpdateInput = Partial<UserCreateInput>
export type UserRead = Pick<User, (typeof USER_READ_FIELDS)[number]>
