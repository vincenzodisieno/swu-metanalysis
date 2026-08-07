import User from '#models/user'
import { search } from '#managers/filters'
import BaseManager from '#managers/base_manager'
import type { ModifierMap } from '#managers/modifiers'
import {
  decodeListQuery,
  TOURNAMENT_SCOPE_FIELDS,
  type ListFilter,
  type ListSort,
} from '#constants/list_query'
import transactionService from '#services/transaction_service'
import {
  createUserValidator,
  updateUserValidator,
  signupValidator,
  loginValidator,
} from '#validators/user'

export default class UserManager extends BaseManager<
  typeof User,
  typeof createUserValidator,
  typeof updateUserValidator
> {
  protected model = User
  protected filters = [search<typeof User>(['fullName', 'email'])]
  protected createValidator = createUserValidator
  protected updateValidator = updateUserValidator
  protected relations = { role: 'role' }

  protected modifiers: ModifierMap = {
    fullName: { column: 'full_name', operators: ['contains'], sortable: true },
    email: { column: 'email', operators: ['contains'], sortable: true },
    roleId: { column: 'role_id', operators: ['eq', 'in'] },
    createdAt: { column: 'created_at', operators: ['gte', 'lte', 'between'], sortable: true },
  }

  protected defaultSort: ListSort[] = [{ field: 'email', direction: 'asc' }]

  async create(payload: unknown) {
    const withRole =
      payload && typeof payload === 'object' && !('roleId' in payload)
        ? { ...payload, roleId: null }
        : payload
    return super.create(withRole)
  }

  async signup(payload: unknown) {
    const { fullName, email, password } = await signupValidator.validate(payload)
    const trx = transactionService.getTransaction()

    const user = await User.create({ fullName, email, password }, { client: trx })
    const token = await User.accessTokens.create(user)

    return { user, token }
  }

  async login(payload: unknown) {
    const { email, password } = await loginValidator.validate(payload)
    const user = await User.verifyCredentials(email, password)
    const token = await User.accessTokens.create(user)

    return { user, token }
  }

  async logout(user: User) {
    if (user.currentAccessToken) {
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }
  }

  /**
   * Null and empty are not the same answer: null is a user who has never set a
   * scope and should get the client's defaults, an empty array is one who
   * cleared the bar on purpose and should not have them put back.
   */
  getScope(user: User): ListFilter[] | null {
    return user.scopeFilters === null ? null : scopeOnly(user.scopeFilters)
  }

  /**
   * Takes the same encoded `q` the lists travel in, so the client stores what it
   * already had to build rather than a second spelling of it, and a malformed
   * one decodes to an empty scope instead of throwing.
   */
  async saveScope(user: User, rawQuery: unknown): Promise<ListFilter[]> {
    const filters = scopeOnly(decodeListQuery(rawQuery).filters)
    user.scopeFilters = filters
    await user.useTransaction(transactionService.getTransaction()).save()
    return filters
  }
}

/**
 * Stored narrow rather than wide: everything else on a filter bar is a search
 * box, and a name typed to find one player is not a setting to carry into the
 * next visit.
 */
function scopeOnly(filters: ListFilter[]): ListFilter[] {
  const allowed = new Set<string>(TOURNAMENT_SCOPE_FIELDS)
  return filters.filter((filter) => allowed.has(filter.field))
}
