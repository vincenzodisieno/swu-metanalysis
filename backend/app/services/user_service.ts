import { AsyncLocalStorage } from 'node:async_hooks'
import type User from '#models/user'

const userStorage = new AsyncLocalStorage<User>()

/**
 * Gives controllers and managers the authenticated user without reaching into
 * `ctx.auth.user!` at every call site — the same shape as TransactionService.
 * UserMiddleware puts the user in the store once silent auth has resolved it;
 * getUser() throws on an anonymous request, so a route that needs a user must
 * still be gated with middleware.auth().
 */
class UserService {
  runWithUser<T>(user: User, callback: () => Promise<T> | T): Promise<T> | T {
    return userStorage.run(user, callback)
  }

  getUser(): User {
    const user = userStorage.getStore()
    if (!user) {
      throw new Error('No authenticated user found. Is the route behind middleware.auth()?')
    }
    return user
  }

  getUserOrNull(): User | null {
    return userStorage.getStore() ?? null
  }

  getUserId(): number {
    return this.getUser().id
  }
}

export default new UserService()
