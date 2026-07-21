import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import User from '#models/user'
import BaseManager from '#managers/base_manager'
import { applySearch } from '#managers/filters'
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
  protected createValidator = createUserValidator
  protected updateValidator = updateUserValidator

  protected applyFilters(
    query: ModelQueryBuilderContract<typeof User, User>,
    filters: Record<string, unknown>
  ) {
    return applySearch(query, filters.search as string | undefined, ['fullName', 'email'])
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
