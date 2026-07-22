import vine from '@vinejs/vine'
import { paginationFields } from '#validators/common'

const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(32)
const roleIds = () => vine.array(vine.number().exists({ table: 'roles', column: 'id' })).optional()

export const listUsersValidator = vine.create({
  ...paginationFields,
  search: vine.string().trim().optional(),
})

export const signupValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

export const createUserValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  roleIds: roleIds(),
})

export const updateUserValidator = vine.create({
  fullName: vine.string().nullable().optional(),
  email: email()
    .unique({
      table: 'users',
      column: 'email',
      filter: (query, _value, field) => {
        const id = Number(field.meta.id)
        if (Number.isInteger(id)) query.whereNot('id', id)
      },
    })
    .optional(),
  password: password().optional(),
  roleIds: roleIds(),
})
