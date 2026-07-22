import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'

export const listRolesValidator = vine.create({
  ...paginationFields,
  search: vine.string().trim().optional(),
})

const permissionIds = () =>
  vine.array(vine.number().exists({ table: 'permissions', column: 'id' })).optional()

export const createRoleValidator = vine.create({
  name: vine.string().maxLength(255),
  slug: vine.string().maxLength(255).unique({ table: 'roles', column: 'slug' }),
  permissionIds: permissionIds(),
})

export const updateRoleValidator = vine.create({
  name: vine.string().maxLength(255).optional(),
  slug: vine
    .string()
    .maxLength(255)
    .unique({
      table: 'roles',
      column: 'slug',
      filter: (query, _value, field) => {
        const id = Number(field.meta.id)
        if (Number.isInteger(id)) query.whereNot('id', id)
      },
    })
    .optional(),
  permissionIds: permissionIds(),
})
