import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import type { AccessToken } from '@adonisjs/auth/access_tokens'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Role from '#models/role'
import type { ListFilter } from '#constants/list_query'
import type { CardLocale } from '#constants/cards'
import { TransactionalAccessTokensProvider } from '#services/access_tokens_provider'
import transactionService from '#services/transaction_service'

const jsonColumn = {
  prepare: (value: unknown) => JSON.stringify(value),
  consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
}

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  static accessTokens = new TransactionalAccessTokensProvider({ tokenableModel: User })
  declare currentAccessToken?: AccessToken

  @belongsTo(() => Role)
  declare role: BelongsTo<typeof Role>

  /** The language to write to them in, and null for whoever never asked for the mail. */
  @column()
  declare weeklyMailLocale: CardLocale | null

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

    /*
     * Through the request's transaction when there is one. The user on the
     * context was found before it opened, so a plain `load` would ask the pool
     * for a second connection while this request already holds one - and the
     * admin tiles on the home page are several such requests at once.
     */
    const trx = transactionService.getTransactionOrNull()
    const role = await Role.query(trx ? { client: trx } : undefined)
      .where('id', this.roleId)
      .preload('permissions')
      .first()
    ;(this as User).$setRelated('role', role)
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
