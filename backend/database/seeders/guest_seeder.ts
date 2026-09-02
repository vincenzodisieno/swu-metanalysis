import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import User from '#models/user'
import { GUEST_EMAIL } from '#constants/sign_ins'

export default class extends BaseSeeder {
  /**
   * The shared account behind "look around without signing up".
   *
   * No password, ever: the only way in is `POST /auth/guest`, so there is no
   * credential to leak and nothing to rotate. Marked verified because there is
   * no inbox to confirm and the login gate would otherwise refuse the one
   * account that is meant to be reachable by anybody.
   */
  async run() {
    const existing = await User.findBy('email', GUEST_EMAIL)
    if (existing) {
      existing.isGuest = true
      existing.password = null
      await existing.save()
      return
    }

    await User.create({
      fullName: 'Ospite',
      email: GUEST_EMAIL,
      password: null,
      roleId: null,
      isGuest: true,
      emailVerifiedAt: DateTime.now(),
    })
  }
}
