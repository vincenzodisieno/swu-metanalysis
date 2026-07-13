import vine from '@vinejs/vine'

/**
 * Validator used by RoleManager when creating a role.
 */
export const createRoleValidator = vine.create({
  name: vine.string().maxLength(255),
  slug: vine.string().maxLength(255).unique({ table: 'roles', column: 'slug' }),
})

/**
 * Validator used by RoleManager when updating a role.
 * Fields are optional since updates are partial.
 */
export const updateRoleValidator = vine.create({
  name: vine.string().maxLength(255).optional(),
  slug: vine
    .string()
    .maxLength(255)
    .unique({
      table: 'roles',
      column: 'slug',
      filter: (query, _value, field) => {
        query.whereNot('id', field.meta.id)
      },
    })
    .optional(),
})
