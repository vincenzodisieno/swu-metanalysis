import SignInManager from '#managers/sign_in_manager'
import type { HttpContext } from '@adonisjs/core/http'

export default class SignInsController {
  async index({}: HttpContext) {
    return { data: await new SignInManager().summary() }
  }
}
