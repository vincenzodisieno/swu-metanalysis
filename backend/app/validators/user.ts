import vine from '@vinejs/vine'
import { listQueryFields, paginationFields } from '#validators/common'

const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(32)
const roleId = () => vine.number().exists({ table: 'roles', column: 'id' }).nullable().optional()

export const listUsersValidator = vine.create({
  ...paginationFields,
  ...listQueryFields,
  search: vine.string().trim().optional(),
})

export const saveScopeValidator = vine.create({
  ...listQueryFields,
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
  roleId: roleId(),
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
  roleId: roleId(),
})
