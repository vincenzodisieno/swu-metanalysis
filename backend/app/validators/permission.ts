import vine from '@vinejs/vine'

/**
 * Validator used by PermissionManager when creating a permission.
 */
export const createPermissionValidator = vine.create({
  name: vine.string().maxLength(255),
  slug: vine.string().maxLength(255).unique({ table: 'permissions', column: 'slug' }),
})

/**
 * Validator used by PermissionManager when updating a permission.
 * Fields are optional since updates are partial.
 */
export const updatePermissionValidator = vine.create({
  name: vine.string().maxLength(255).optional(),
  slug: vine
    .string()
    .maxLength(255)
    .unique({
      table: 'permissions',
      column: 'slug',
      filter: (query, _value, field) => {
        query.whereNot('id', field.meta.id)
      },
    })
    .optional(),
})
