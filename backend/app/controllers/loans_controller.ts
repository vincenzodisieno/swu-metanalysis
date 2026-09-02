import LoanManager from '#managers/loan_manager'
import { createLoanValidator } from '#validators/loan'
import type { HttpContext } from '@adonisjs/core/http'

export default class LoansController {
  /** Both what this person lent and what they are holding; see LoanManager.list. */
  async index({ auth }: HttpContext) {
    return { data: await new LoanManager().list(auth.getUserOrFail()) }
  }

  async store({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(createLoanValidator)

    return { data: await new LoanManager().create(auth.getUserOrFail(), payload) }
  }

  async returned({ auth, params }: HttpContext) {
    return { data: await new LoanManager().markReturned(auth.getUserOrFail(), params.id) }
  }
}
