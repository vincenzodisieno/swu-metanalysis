import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'

const deckName = () => vine.string().trim().minLength(1).maxLength(255)

/** The scope the followed decks are read in, like every other report. */
export const followingScopeValidator = vine.create({ ...listQueryFields })

/**
 * Without `exists`, which only a started application knows. The weekly mail's job brings
 * this file into the ace commands, and those are all loaded before the application starts:
 * one rule asking for the database here stops every command, and the deploy with them.
 * The manager looks the player up instead.
 */
const playerId = () => vine.number().positive().withoutDecimals()

/** Null takes the claim back. */
export const claimPlayerValidator = vine.create({
  playerId: playerId().nullable(),
})

export const followPlayerValidator = vine.create({
  playerId: playerId(),
  following: vine.boolean(),
})

export const followDeckValidator = vine.create({
  leader: deckName(),
  base: deckName(),
  following: vine.boolean(),
})

export const weeklyMailValidator = vine.create({ subscribed: vine.boolean() })

export const unsubscribeValidator = vine.create({ token: vine.string().trim().maxLength(512) })
