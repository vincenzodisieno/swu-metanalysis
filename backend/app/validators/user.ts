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

/** Nothing here says that an address is taken; see UserManager.signup. */
export const signupValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email(),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/**
 * The password is optional, and leaving it out is the normal path: the account
 * is created without one and the user chooses it from an invitation link, so
 * no administrator ever handles a password that is not their own.
 */
export const createUserValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password().optional(),
  roleId: roleId(),
})

export const forgotPasswordValidator = vine.create({
  email: email(),
})

export const resendVerificationValidator = vine.create({
  email: email(),
})

export const verifyEmailValidator = vine.create({
  token: vine.string().trim().minLength(16),
})

export const resetPasswordValidator = vine.create({
  token: vine.string().trim().minLength(16),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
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
