import User from '#models/user'
import { search } from '#managers/filters'
import BaseManager from '#managers/base_manager'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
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
}
