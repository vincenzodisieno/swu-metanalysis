import LoanManager from '#managers/loan_manager'
import {
  createLoanValidator,
  listLoansValidator,
  returnLoanValidator,
  updateLoanValidator,
} from '#validators/loan'
import type { HttpContext } from '@adonisjs/core/http'

export default class LoansController {
  /** What this person lent and what they are holding, narrowed; see LoanManager.list. */
  async index({ auth, request }: HttpContext) {
    const filters = await request.validateUsing(listLoansValidator)

    return { data: await new LoanManager().list(auth.getUserOrFail(), filters) }
  }

  /** Everyone on the other end of the reader's loans; see LoanManager.counterparts. */
  async counterparts({ auth }: HttpContext) {
    return { data: await new LoanManager().counterparts(auth.getUserOrFail()) }
  }

  async store({ auth, request }: HttpContext) {
    const payload = await request.validateUsing(createLoanValidator)

    return { data: await new LoanManager().create(auth.getUserOrFail(), payload) }
  }

  /** The day it is due back; see LoanManager.update. */
  async update({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(updateLoanValidator)

    return { data: await new LoanManager().update(auth.getUserOrFail(), params.id, payload) }
  }

  /** Off the page of whoever was written down as holding it; see LoanManager.disown. */
  async disown({ auth, params, response }: HttpContext) {
    await new LoanManager().disown(auth.getUserOrFail(), params.id)

    return response.noContent()
  }

  /** All the copies back, or `quantity` of them; see LoanManager.markReturned. */
  async returned({ auth, params, request }: HttpContext) {
    const payload = await request.validateUsing(returnLoanValidator)

    return {
      data: await new LoanManager().markReturned(auth.getUserOrFail(), params.id, payload),
    }
  }
}
