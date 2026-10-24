import { Exception } from '@adonisjs/core/exceptions'
import CollectionItem from '#models/collection_item'
import Loan from '#models/loan'
import type CardVariant from '#models/card_variant'
import type User from '#models/user'
import transactionService from '#services/transaction_service'
import { serializeCard, withTranslation, type EntryCardEntry } from '#managers/entry_manager'
import {
  addCollectionItemValidator,
  setPrintingValidator,
  updateCollectionItemValidator,
} from '#validators/collection'
import type { CardLocale } from '#constants/cards'
import { printingFamily } from '#constants/star_wars'

/** One printing somebody owns, with what is currently out of their hands. */
export type CollectionEntry = {
  id: number
  cardVariantId: number
  locale: CardLocale
  /** `Standard`, `Hyperspace Foil`, `Weekly Play` - the publisher's own word. */
  variantType: string
  /** The set and number this printing carries, which a promo does not share with the card. */
  set: string
  setName: string | null
  number: string
  quantity: number
  /** Copies out on loan right now. Never above `quantity`; see lend(). */
  lent: number
  /** What could be handed to somebody today. */
  available: number
  note: string | null
  card: EntryCardEntry['card']
}

/** What one person has of one card, printing by printing, with who holds what. */
export type CardHolding = {
  total: number
  lent: number
  available: number
  rows: {
    itemId: number
    cardVariantId: number
    variantType: string
    set: string
    number: string
    locale: CardLocale
    quantity: number
    lent: number
    available: number
    loans: { id: number; quantity: number; borrower: string; lentAt: string }[]
  }[]
}

export class NotYoursException extends Exception {
  static status = 404
  static code = 'E_NOT_YOURS'

  /**
   * 404 rather than 403, deliberately.
   *
   * A collection is private, and answering "this exists but is not yours" for a
   * row somebody guessed the id of turns the endpoint into a way to count other
   * people's cards.
   */
  constructor() {
    super('No such item in your collection')
  }
}

export default class CollectionManager {
  /**
   * Everything in one person's collection, newest first.
   *
   * Scoped to the owner on every query in this class, never on the route: a
   * filter that lives in one place is a filter that cannot be forgotten in the
   * next method somebody adds.
   */
  async list(user: User): Promise<CollectionEntry[]> {
    const trx = transactionService.getTransaction()
    const items = await CollectionItem.query({ client: trx })
      .where('userId', user.id)
      .preload('cardVariant', (variant) => variant.preload('card', withTranslation))
      .orderBy('createdAt', 'desc')

    const lentByItem = await this.openLoanCounts(items.map((item) => item.id))

    return items.map((item) => this.serialize(item, lentByItem.get(item.id) ?? 0))
  }

  /**
   * Everything this person has of one card: the printings, and who holds them.
   *
   * The card detail is the only place any of this is asked from now, so it is
   * one request rather than three - the counts, the rows and the open loans are
   * read together because they are drawn together, and a panel that fetched
   * them separately would draw itself twice.
   */
  async forCard(user: User, cardId: number | string): Promise<CardHolding> {
    const trx = transactionService.getTransaction()
    const items = await CollectionItem.query({ client: trx })
      .where('collection_items.user_id', user.id)
      .join('card_variants as v', 'v.id', 'collection_items.card_variant_id')
      .where('v.card_id', Number(cardId))
      .select('collection_items.*')
      .preload('cardVariant')
      .orderBy('v.variant_type', 'asc')

    const loans = await Loan.query({ client: trx })
      .whereIn(
        'collectionItemId',
        items.map((item) => item.id)
      )
      .whereNull('returnedAt')
      .preload('borrower')

    const rows = items.map((item) => {
      const open = loans.filter((loan) => loan.collectionItemId === item.id)
      const lent = open.reduce((total, loan) => total + loan.quantity, 0)

      return {
        itemId: item.id,
        cardVariantId: item.cardVariantId,
        variantType: item.cardVariant?.variantType ?? 'Standard',
        set: item.cardVariant?.set ?? '',
        number: item.cardVariant?.number ?? '',
        locale: item.locale,
        quantity: item.quantity,
        lent,
        available: item.quantity - lent,
        loans: open.map((loan) => ({
          id: loan.id,
          quantity: loan.quantity,
          borrower: loan.borrowerName ?? loan.borrower?.fullName ?? loan.borrower?.email ?? '',
          lentAt: loan.lentAt.toISO()!,
        })),
      }
    })

    const total = rows.reduce((sum, row) => sum + row.quantity, 0)
    const lent = rows.reduce((sum, row) => sum + row.lent, 0)

    return { total, lent, available: total - lent, rows }
  }

  /**
   * How many of everything this person owns, in each shape a page reads it in.
   *
   * The whole collection in one answer rather than a count per card: a catalog
   * page draws sixty tiles and scrolls to hundreds, and asking per tile would
   * be a query per picture. A collection is small - it is one person's cards -
   * so the cheap thing is to hand it over once and let the client read it.
   *
   * By card for the tile, which asks "do I have this at all"; by printing for
   * the panel, which asks "which of these do I have".
   */
  async owned(user: User): Promise<{
    byCard: Record<number, number>
    byVariant: Record<number, number>
    byFamily: Record<string, number>
    byPrinting: Record<string, number>
  }> {
    const rows = await CollectionItem.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .join('card_variants as v', 'v.id', 'collection_items.card_variant_id')
      .select(
        'v.card_id as card_id',
        'collection_items.card_variant_id as variant_id',
        'v.variant_type as variant_type',
        'collection_items.locale',
        'collection_items.quantity'
      )

    const byCard: Record<number, number> = {}
    const byVariant: Record<number, number> = {}
    const byFamily: Record<string, number> = {}
    const byPrinting: Record<string, number> = {}

    for (const row of rows) {
      const extras = (row as unknown as { $extras: Record<string, string> }).$extras
      const cardId = Number(extras.card_id)
      const variantId = Number(extras.variant_id)
      const total = row.quantity

      byCard[cardId] = (byCard[cardId] ?? 0) + total
      byVariant[variantId] = (byVariant[variantId] ?? 0) + total

      /*
       * And by language, because that is what a count is set in: the card page
       * moves one language's copies, and showing it the total of every language
       * made one tap on +1 over two English copies, read in Italian, write three
       * Italian ones.
       */
      byPrinting[`${variantId}:${row.locale}`] = total

      /*
       * By family as well, because a catalog tile is a family and not a row.
       *
       * The grid shows one tile per version - Standard, Prestige, Weekly Play -
       * and the foil and hyperspace printings sit inside the Standard one. A
       * tile that counted only its own row said "you have none" to somebody
       * holding two Standard Foils, and the totals across tiles did not add up
       * to what the collection actually held.
       */
      const key = `${cardId}:${printingFamily(extras.variant_type)}`
      byFamily[key] = (byFamily[key] ?? 0) + total
    }

    return { byCard, byVariant, byFamily, byPrinting }
  }

  /**
   * Adds copies, or raises the count of a printing already there.
   *
   * `updateOrCreate` on the natural key rather than an insert: owning three of
   * something and then two more is owning five, not two rows the interface would
   * have to add up every time it drew them.
   */
  async add(user: User, payload: unknown): Promise<CollectionEntry> {
    const data = await addCollectionItemValidator.validate(payload)
    const trx = transactionService.getTransaction()

    const existing = await CollectionItem.query({ client: trx })
      .where('userId', user.id)
      .where('cardVariantId', data.cardVariantId)
      .where('locale', data.locale)
      .first()

    const item = existing
      ? await existing
          .merge({
            quantity: existing.quantity + data.quantity,
            note: data.note ?? existing.note,
          })
          .useTransaction(trx)
          .save()
      : await CollectionItem.create(
          {
            userId: user.id,
            cardVariantId: data.cardVariantId,
            locale: data.locale,
            quantity: data.quantity,
            note: data.note ?? null,
          },
          { client: trx }
        )

    return this.detail(user, item.id)
  }

  /**
   * Sets how many of one printing this person has, creating or removing the row.
   *
   * Addressed by printing and language rather than by row id, because the
   * catalog knows what it is looking at and not what the collection calls it.
   * Zero deletes: a row saying you own none of something is not a fact about
   * your collection, it is a leftover.
   */
  async setPrinting(user: User, cardVariantId: number | string, payload: unknown) {
    const data = await setPrintingValidator.validate(payload)
    const trx = transactionService.getTransaction()

    const existing = await CollectionItem.query({ client: trx })
      .where('userId', user.id)
      .where('cardVariantId', Number(cardVariantId))
      .where('locale', data.locale)
      .first()

    if (data.quantity === 0) {
      if (existing) await this.remove(user, existing.id)
      return { quantity: 0 }
    }

    if (!existing) {
      await CollectionItem.create(
        {
          userId: user.id,
          cardVariantId: Number(cardVariantId),
          locale: data.locale,
          quantity: data.quantity,
          note: null,
        },
        { client: trx }
      )

      return { quantity: data.quantity }
    }

    // Through update() so the "not below what is lent" rule is stated once.
    await this.update(user, existing.id, { quantity: data.quantity, note: existing.note })

    return { quantity: data.quantity }
  }

  /**
   * Sets the count outright, which is what correcting a miscount means.
   *
   * Refused below what is already lent out: the copies exist, somebody has
   * them, and a collection that says two while three are in someone else's
   * folder is a record that has stopped being one.
   */
  async update(user: User, id: number | string, payload: unknown): Promise<CollectionEntry> {
    const data = await updateCollectionItemValidator.validate(payload)
    const item = await this.own(user, id)
    const lent = await this.openLoanQuantity(item.id)

    if (data.quantity < lent) {
      throw new Exception(`${lent} of these are on loan; the count cannot go below that`, {
        status: 422,
        code: 'E_BELOW_LENT',
      })
    }

    await item
      .merge({ quantity: data.quantity, note: data.note ?? null })
      .useTransaction(transactionService.getTransaction())
      .save()

    return this.detail(user, item.id)
  }

  /** Refused while copies are out: the loan record would lose what it points at. */
  async remove(user: User, id: number | string): Promise<void> {
    const item = await this.own(user, id)

    if ((await this.openLoanQuantity(item.id)) > 0) {
      throw new Exception('Some of these are on loan; get them back before removing them', {
        status: 422,
        code: 'E_STILL_LENT',
      })
    }

    await item.useTransaction(transactionService.getTransaction()).delete()
  }

  async detail(user: User, id: number | string): Promise<CollectionEntry> {
    const item = await this.own(user, id)
    await item.load('cardVariant', (variant) => variant.preload('card', withTranslation))

    return this.serialize(item, await this.openLoanQuantity(item.id))
  }

  /** The row, only if it belongs to the person asking; see NotYoursException. */
  async own(user: User, id: number | string): Promise<CollectionItem> {
    const item = await CollectionItem.query({ client: transactionService.getTransaction() })
      .where('id', Number(id))
      .where('userId', user.id)
      .first()

    if (!item) throw new NotYoursException()

    return item
  }

  async openLoanQuantity(itemId: number): Promise<number> {
    const counts = await this.openLoanCounts([itemId])

    return counts.get(itemId) ?? 0
  }

  /** One query for a whole page of items, rather than one per row. */
  async openLoanCounts(itemIds: number[]): Promise<Map<number, number>> {
    if (itemIds.length === 0) return new Map()

    const rows = await Loan.query({ client: transactionService.getTransaction() })
      .whereIn('collectionItemId', itemIds)
      .whereNull('returnedAt')
      .groupBy('collectionItemId')
      .select('collectionItemId')
      .sum('quantity as total')

    return new Map(
      rows.map((row) => [
        row.collectionItemId,
        Number((row as unknown as { $extras: { total: string } }).$extras.total),
      ])
    )
  }

  private serialize(item: CollectionItem, lent: number): CollectionEntry {
    const variant = item.cardVariant as CardVariant | undefined

    return {
      id: item.id,
      cardVariantId: item.cardVariantId,
      locale: item.locale,
      variantType: variant?.variantType ?? 'Standard',
      set: variant?.set ?? '',
      setName: variant?.setName ?? null,
      number: variant?.number ?? '',
      quantity: item.quantity,
      lent,
      available: item.quantity - lent,
      note: item.note,
      /*
       * The card for its name and its type, the printing for its picture: a
       * promo is the same card with different art, and showing the expansion
       * art beside "Weekly Play" would deny the very distinction the row exists
       * to make.
       */
      card: variant?.card
        ? { ...serializeCard(variant.card)!, frontArt: variant.frontArt, backArt: variant.backArt }
        : null,
    }
  }
}
