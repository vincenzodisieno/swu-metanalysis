import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Role from '#models/role'
import Permission from '#models/permission'
import { PERMISSIONS } from '#constants/permissions'

export default class extends BaseSeeder {
  async run() {
    const permissions = await Permission.updateOrCreateMany(
      'slug',
      PERMISSIONS.map((permission) => permission)
    )

    const adminRole = await Role.updateOrCreate(
      { slug: 'admin' },
      { name: 'Administrator', slug: 'admin' }
    )

    await adminRole.related('permissions').sync(permissions.map((permission) => permission.id))
  }
}
