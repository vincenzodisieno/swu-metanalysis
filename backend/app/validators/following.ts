import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'

const deckName = () => vine.string().trim().minLength(1).maxLength(255)

/** The scope the followed decks are read in, like every other report. */
export const followingScopeValidator = vine.create({ ...listQueryFields })

/** Null takes the claim back. */
export const claimPlayerValidator = vine.create({
  playerId: vine.number().exists({ table: 'players', column: 'id' }).nullable(),
})

export const followPlayerValidator = vine.create({
  playerId: vine.number().exists({ table: 'players', column: 'id' }),
  following: vine.boolean(),
})

export const followDeckValidator = vine.create({
  leader: deckName(),
  base: deckName(),
  following: vine.boolean(),
})

export const weeklyMailValidator = vine.create({ subscribed: vine.boolean() })

export const unsubscribeValidator = vine.create({ token: vine.string().trim().maxLength(512) })
