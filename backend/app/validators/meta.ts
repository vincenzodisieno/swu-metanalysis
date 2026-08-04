import vine from '@vinejs/vine'

export const deckCardsValidator = vine.create({
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})
