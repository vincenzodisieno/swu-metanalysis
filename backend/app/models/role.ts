import { RoleSchema } from '#database/schema'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Permission from '#models/permission'

export default class Role extends RoleSchema {
  @manyToMany(() => Permission, {
    pivotTable: 'role_permissions',
  })
  declare permissions: ManyToMany<typeof Permission>
}

export const ROLE_CREATE_FIELDS = ['name', 'slug'] as const

export const ROLE_READ_FIELDS = ['id', 'name', 'slug', 'createdAt', 'updatedAt'] as const

export type RoleCreateInput = Pick<Role, (typeof ROLE_CREATE_FIELDS)[number]>
export type RoleUpdateInput = Partial<RoleCreateInput>
export type RoleRead = Pick<Role, (typeof ROLE_READ_FIELDS)[number]>
