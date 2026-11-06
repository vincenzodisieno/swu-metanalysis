import vine from '@vinejs/vine'

const quantity = () => vine.number().min(0).withoutDecimals().max(99)
const note = () => vine.string().trim().maxLength(500).nullable().optional()
const source = () => vine.string().trim().maxLength(200).nullable().optional()

/** How many copies of this card the reader wants to own in all; zero takes it off. */
export const setWishValidator = vine.create({
  cardId: vine.number().exists({ table: 'cards', column: 'id' }),
  quantity: quantity(),
  note: note(),
  source: source(),
})

/** Several at once, by name: what a list is missing, from the coverage panel. */
export const addWishesValidator = vine.create({
  cards: vine
    .array(
      vine.object({
        name: vine.string().trim().minLength(1).maxLength(200),
        quantity: vine.number().positive().withoutDecimals().max(99),
      })
    )
    .minLength(1)
    .maxLength(120),
  source: source(),
})

/** Turns the wishlist's link on or off. */
export const shareWishlistValidator = vine.create({ shared: vine.boolean() })

export const updateWishValidator = vine.create({ quantity: quantity(), note: note() })
