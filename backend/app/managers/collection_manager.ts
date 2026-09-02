import { Exception } from '@adonisjs/core/exceptions'
import CollectionItem from '#models/collection_item'
import Loan from '#models/loan'
import type CardVariant from '#models/card_variant'
import type User from '#models/user'
import transactionService from '#services/transaction_service'
import { serializeCard, withTranslation, type EntryCardEntry } from '#managers/entry_manager'
import { addCollectionItemValidator, updateCollectionItemValidator } from '#validators/collection'
import type { CardLocale } from '#constants/cards'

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
