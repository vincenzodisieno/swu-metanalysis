import { PasswordResetTokenSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import type { PasswordTokenType } from '#constants/auth'

export default class PasswordResetToken extends PasswordResetTokenSchema {
  declare type: PasswordTokenType

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
