import { SignInSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import type { SignInKind } from '#constants/sign_ins'

export default class SignIn extends SignInSchema {
  @column()
  declare kind: SignInKind

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
