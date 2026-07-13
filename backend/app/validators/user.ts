import vine from '@vinejs/vine'

/**
 * Shared rules for email and password.
 */
const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(32)

/**
 * Validator to use when performing self-signup
 */
export const signupValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

/**
 * Validator to use before validating user credentials
 * during login
 */
export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/**
 * Validator used by UserManager when an admin creates a user directly.
 */
export const createUserValidator = vine.create({
  fullName: vine.string().nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
})

/**
 * Validator used by UserManager when an admin updates a user.
 * Fields are optional since updates are partial.
 */
export const updateUserValidator = vine.create({
  fullName: vine.string().nullable().optional(),
  email: email()
    .unique({
      table: 'users',
      column: 'email',
      filter: (query, _value, field) => {
        query.whereNot('id', field.meta.id)
      },
    })
    .optional(),
  password: password().optional(),
})
