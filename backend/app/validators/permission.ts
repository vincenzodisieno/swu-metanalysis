import vine from '@vinejs/vine'

export const createPermissionValidator = vine.create({
  name: vine.string().maxLength(255),
  slug: vine.string().maxLength(255).unique({ table: 'permissions', column: 'slug' }),
})

export const updatePermissionValidator = vine.create({
  name: vine.string().maxLength(255).optional(),
  slug: vine
    .string()
    .maxLength(255)
    .unique({
      table: 'permissions',
      column: 'slug',
      filter: (query, _value, field) => {
        const id = Number(field.meta.id)
        if (Number.isInteger(id)) query.whereNot('id', id)
      },
    })
    .optional(),
})
