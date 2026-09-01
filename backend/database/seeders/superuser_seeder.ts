import { DateTime } from 'luxon'
import env from '#start/env'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import User from '#models/user'
import Role from '#models/role'

export default class extends BaseSeeder {
  async run() {
    const adminRole = await Role.findByOrFail('slug', 'admin')
    const email = env.get('ADMIN_EMAIL')

    const existing = await User.findBy('email', email)

    /**
     * The password is written once, at creation, and never again.
     *
     * This ran on every container start and used to `updateOrCreate` the whole
     * row, which reset the password to whatever ADMIN_PASSWORD held. Two
     * consequences, both bad: the value in the secret store stayed the live
     * password forever, and changing it from inside the app was silently undone
     * by the next deploy.
     *
     * The role is reasserted, because that is configuration rather than a
     * credential: it can legitimately drift, and putting it back is what this
     * seeder is for.
     */
    if (existing) {
      existing.roleId = adminRole.id
      await existing.save()
      return
    }

    await User.create({
      fullName: 'Admin',
      email,
      password: env.get('ADMIN_PASSWORD'),
      roleId: adminRole.id,
      // Confirmed on creation: this address was written into the secret store
      // by whoever runs the machine, and there is no inbox to send a link to
      // before the app has ever sent a mail. Left unset, the first deploy of a
      // new environment locks out its own superuser.
      emailVerifiedAt: DateTime.now(),
    })
  }
}
