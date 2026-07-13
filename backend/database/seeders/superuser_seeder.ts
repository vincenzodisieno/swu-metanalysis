import env from '#start/env'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import User from '#models/user'
import Role from '#models/role'

/**
 * Runs after role_permission_seeder (alphabetical seeder order: 'r' < 's')
 * - depends on the "admin" role it creates.
 */
export default class extends BaseSeeder {
  async run() {
    const user = await User.updateOrCreate(
      { email: env.get('ADMIN_EMAIL') },
      {
        fullName: 'Admin',
        email: env.get('ADMIN_EMAIL'),
        password: env.get('ADMIN_PASSWORD'),
      }
    )

    const adminRole = await Role.findByOrFail('slug', 'admin')
    await user.related('roles').sync([adminRole.id])
  }
}
