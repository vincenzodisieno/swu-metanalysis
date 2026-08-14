import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { CardVariantSchema } from '#database/schema'
import Card from '#models/card'

/**
 * One printing of a card: the plain one, its foil, the hyperspace art, a
 * store showdown prize.
 *
 * Kept apart from `cards` because the two answer different questions. A deck
 * asks which card, and there is one answer however many ways it was printed;
 * a collector asks which printing, and every one has its own art, its own
 * collector number and its own price.
 */
export default class CardVariant extends CardVariantSchema {
  @belongsTo(() => Card)
  declare card: BelongsTo<typeof Card>
}

export const CARD_VARIANT_READ_FIELDS = [
  'id',
  'set',
  'setName',
  'number',
  'variantType',
  'frontArt',
  'backArt',
  'rarity',
] as const
