import { CardSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import CardPrice from '#models/card_price'
import CardTranslation from '#models/card_translation'
import CardVariant from '#models/card_variant'
import { DISPLAY_CURRENCY, headlinePrice, type PriceSource } from '#constants/prices'
import { familyPriceVariants, printingFamily } from '#constants/star_wars'

const jsonColumn = {
  prepare: (value: unknown) => JSON.stringify(value),
  consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
}

export default class Card extends CardSchema {
  @column(jsonColumn)
  declare aspects: string[]

  @column(jsonColumn)
  declare arenas: string[]

  @column(jsonColumn)
  declare traits: string[]

  @column(jsonColumn)
  declare keywords: string[]

  @hasMany(() => CardPrice)
  declare prices: HasMany<typeof CardPrice>

  /**
   * Preloaded filtered to one language, so there is never more than one - the
   * reader asked for a language, not for all of them.
   */
  @hasMany(() => CardTranslation)
  declare translations: HasMany<typeof CardTranslation>

  /** Every printing of this card, the plain one included. */
  @hasMany(() => CardVariant)
  declare variants: HasMany<typeof CardVariant>

  /**
   * The rate the catalog converts this row's price at, put here by the manager.
   *
   * Carried on the model rather than looked up per card: one list is sixty
   * cards and they all convert at the same rate, so fetching it once and
   * handing it down beats sixty identical queries.
   */
  declare displayRate?: number | null

  /**
   * The headline price, where the catalog has preloaded one, in euro.
   *
   * A getter rather than a column so the catalog can carry it without a second
   * request per card, and so the field list below stays the one place that says
   * what a client may read.
   */
  get price(): { amount: number; currency: string; source: PriceSource } | null {
    /*
     * This version's plain finish, which is what "what does this cost" means in
     * a grid; its foil and hyperspace are quoted beside it on the detail, and
     * the other versions are entries of their own.
     *
     * Falls back through the finishes rather than showing nothing: a card that
     * only exists as a foil - the Gamegenic bases, the promos sold foil-only -
     * has no plain quote, and an empty cell would read as "no price known"
     * when one is.
     *
     * Outside the catalog list the row is the card rather than one of its
     * versions, and a card is its own anchor; see catalogSource.
     */
    const anchor = this.$extras.anchor
    const wanted = familyPriceVariants(
      printingFamily(this.variantType ?? ''),
      anchor === undefined ? true : Boolean(anchor)
    )
    const price = wanted.flatMap(
      (variant) => this.prices?.filter((row) => row.variant === variant) ?? []
    )[0]
    const amount = price ? headlinePrice(price) : null
    if (!price || amount === null) return null

    const rate = this.displayRate
    return rate === null || rate === undefined
      ? { amount, currency: price.currency, source: price.source }
      : {
          amount: Number((amount * rate).toFixed(2)),
          currency: DISPLAY_CURRENCY,
          source: price.source,
        }
  }

  /**
   * The heading this card sits under in the catalog, null for an expansion's
   * own cards. Computed by the query rather than stored; see cardSectionSql.
   */
  get section(): string | null {
    return extra(this.$extras.section)
  }

  /** The award inside that heading, where the set hands out several. */
  get tier(): string | null {
    return extra(this.$extras.tier)
  }

  /**
   * What identifies a row of the catalog, which is a version rather than a
   * card: four store showdown tiers all carry one card's id, so the id alone
   * cannot key a list of them.
   */
  get printingUid(): string | null {
    return extra(this.$extras.printing_uid) ?? this.cardUid
  }

  /**
   * The `card_variants` row this catalog tile is, which is what a collection
   * counts: owning a Weekly Play promo is owning that row and not the card.
   */
  get printingId(): number | null {
    const value = this.$extras.printing_id
    return value === null || value === undefined ? null : Number(value)
  }

  /**
   * Every printing of the tile's version, the plain one first: Standard, its
   * foil, hyperspace and hyperspace foil under one Standard tile. Null outside
   * the catalog list, which is the only query that computes it.
   */
  get finishes(): CardFinish[] | null {
    return (this.$extras.finishes as CardFinish[] | undefined) ?? null
  }
}

/** One printing inside a catalog tile's version; see Card.finishes. */
export type CardFinish = { id: number; variantType: string; set: string; number: string }

const extra = (value: unknown) => (value === null || value === undefined ? null : String(value))

export const CARD_READ_FIELDS = [
  'id',
  'set',
  'number',
  'name',
  'subtitle',
  'type',
  'aspects',
  'arenas',
  'traits',
  'cost',
  'power',
  'hp',
  'rarity',
  'keywords',
  'text',
  'deployBox',
  'epicAction',
  'rules',
  'isUnique',
  'upgradePower',
  'upgradeHp',
  'artist',
  'frontArt',
  'backArt',
  'setName',
  'variantType',
  'mainSet',
  'price',
  'section',
  'tier',
  'printingUid',
  'printingId',
  'finishes',
] as const
