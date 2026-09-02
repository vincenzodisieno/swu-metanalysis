import LoanManager from '#managers/loan_manager'
import { createLoanValidator } from '#validators/loan'
import type { HttpContext } from '@adonisjs/core/http'

export default class LoansController {
  /** Both what this person lent and what they are holding; see LoanManager.list. */
  async index({ auth }: HttpContext) {
    return { data: await new LoanManager().list(auth.getUserOrFail()) }
  }

  /**
   * Who a card can be lent to: everyone with an account, by name.
   *
   * Deliberately open to any signed-in reader. A loan is an agreement between
   * two people who already know each other, and picking the borrower from a
   * list is what lets them see, on their own page, what they are holding - an
   * address typed into a box reaches the same account but tells the reader
   * nothing about whether they got the right one.
   */
  async people({ auth }: HttpContext) {
    return { data: await new LoanManager().people(auth.getUserOrFail()) }
  }

  async store({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(createLoanValidator)

    return { data: await new LoanManager().create(auth.getUserOrFail(), payload) }
  }

  async returned({ auth, params }: HttpContext) {
    return { data: await new LoanManager().markReturned(auth.getUserOrFail(), params.id) }
  }
}
