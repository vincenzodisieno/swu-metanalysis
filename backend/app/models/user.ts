import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import type { AccessToken } from '@adonisjs/auth/access_tokens'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Role from '#models/role'
import type { ListFilter } from '#constants/list_query'
import { TransactionalAccessTokensProvider } from '#services/access_tokens_provider'

const jsonColumn = {
  prepare: (value: unknown) => JSON.stringify(value),
  consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
}

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  static accessTokens = new TransactionalAccessTokensProvider({ tokenableModel: User })
  declare currentAccessToken?: AccessToken

  @belongsTo(() => Role)
  declare role: BelongsTo<typeof Role>

  /**
   * The tournament scope this user last left a filter bar in, so it survives a
   * navigation. Only the scope fields are ever stored - a search box is a
   * question about one visit, not a setting.
   */
  @column(jsonColumn)
  declare scopeFilters: ListFilter[] | null

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }

  async loadPermissions() {
    const slugs = new Set<string>()
    if (!this.roleId) return slugs

    await (this as User).load('role', (query) => query.preload('permissions'))
    if (this.role) {
      for (const permission of this.role.permissions) {
        slugs.add(permission.slug)
      }
    }
    return slugs
  }
}

export const USER_READ_FIELDS = [
  'isGuest',
  'id',
  'fullName',
  'email',
  'roleId',
  'createdAt',
  'updatedAt',
  'initials',
] as const
