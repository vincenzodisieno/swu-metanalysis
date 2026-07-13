import { PermissionSchema } from '#database/schema'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Role from '#models/role'

export default class Permission extends PermissionSchema {
  @manyToMany(() => Role, {
    pivotTable: 'role_permissions',
  })
  declare roles: ManyToMany<typeof Role>
}

/**
 * Fields a client must send to create/update a permission. Single source
 * of truth for PermissionCreateInput/PermissionUpdateInput below and for
 * PermissionManager.
 */
export const PERMISSION_CREATE_FIELDS = ['name', 'slug'] as const

/**
 * Fields exposed to clients. Single source of truth for PermissionRead
 * below and for PermissionTransformer#toObject - never hardcode this key
 * list elsewhere.
 */
export const PERMISSION_READ_FIELDS = ['id', 'name', 'slug', 'createdAt', 'updatedAt'] as const

export type PermissionCreateInput = Pick<Permission, (typeof PERMISSION_CREATE_FIELDS)[number]>
export type PermissionUpdateInput = Partial<PermissionCreateInput>
export type PermissionRead = Pick<Permission, (typeof PERMISSION_READ_FIELDS)[number]>
