import { Exception } from '@adonisjs/core/exceptions'
import CollectionItem from '#models/collection_item'
import Loan from '#models/loan'
import type CardVariant from '#models/card_variant'
import type User from '#models/user'
import transactionService from '#services/transaction_service'
import { serializeCard, withTranslation, type EntryCardEntry } from '#managers/entry_manager'
import {
  addCollectionItemValidator,
  coverageValidator,
  setPrintingValidator,
  updateCollectionItemValidator,
} from '#validators/collection'
import { cardKey, type CardLocale } from '#constants/cards'
import { isTokenSql, printingFamily, priceVariantSql } from '#constants/star_wars'
import { DISPLAY_CURRENCY, RATE_BASE } from '#constants/prices'
import { isOverdue } from '#constants/loans'
import CurrencyManager from '#managers/currency_manager'
import { DateTime } from 'luxon'

const nameOf = (user: User | null | undefined) => user?.fullName ?? user?.email?.split('@')[0] ?? ''

function holdingLoan(loan: Loan) {
  const dueOn = loan.dueOn?.toISODate() ?? null

  return {
    id: loan.id,
    quantity: loan.quantity,
    lentAt: loan.lentAt.toISO()!,
    dueOn,
    overdue: isOverdue(dueOn, loan.returnedAt !== null, DateTime.now().toISODate()!),
  }
}

/** One printing somebody owns, with what is currently out of their hands. */
export type CollectionEntry = {
  id: number
  cardVariantId: number
  locale: CardLocale | null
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

type HoldingLoan = {
  id: number
  quantity: number
  lentAt: string
  dueOn: string | null
  overdue: boolean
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
    locale: CardLocale | null
    quantity: number
    lent: number
    available: number
    loans: (HoldingLoan & { borrower: string })[]
  }[]
  /**
   * Somebody else's copies of this card the reader is holding.
   *
   * On the card because that is where the borrower looks: "do I still have
   * Marco's Vader" is asked with Vader open, and a list of what you owe that
   * lives anywhere else is a list nobody opens.
   */
  borrowed: (HoldingLoan & {
    lender: string
    variantType: string
    set: string
    number: string
    locale: CardLocale | null
  })[]
}

type Money = { amount: number; currency: string }

/** One card of a list held against the collection; see CollectionManager.coverage. */
export type CoverageRow = {
  name: string
  needed: number
  /** Every copy that is the reader's, whatever the printing or the language. */
  owned: number
  /** Of those, the ones somebody else is holding. */
  lent: number
  /** Somebody else's copies the reader is holding. */
  borrowed: number
  /** What could go in the deck box today. */
  inHand: number
  /** Copies to buy to own the list. */
  missing: number
  /** Copies short for tonight, counting loans both ways. */
  missingNow: number
  unitPrice: Money | null
  missingCost: Money | null
}

export type CollectionCoverage = {
  rows: CoverageRow[]
  needed: number
  owned: number
  percent: number
  missing: number
  missingNow: number
  /** Copies the reader owns but cannot use tonight, because they are lent out. */
  lentAway: number
  missingCost: Money | null
  /** Missing cards with no price to add up, said rather than counted as free. */
  unpricedMissing: number
}

const emptyCoverage = (): CollectionCoverage => ({
  rows: [],
  needed: 0,
  owned: 0,
  percent: 0,
  missing: 0,
  missingNow: 0,
  lentAway: 0,
  missingCost: null,
  unpricedMissing: 0,
})

/** One person's collection in figures; see CollectionManager.summary. */
export type CollectionSummary = {
  /** Distinct cards, whatever the version or language. */
  cards: number
  copies: number
  /** Copies of the reader's that somebody else is holding. */
  lent: number
  /** Somebody else's copies the reader is holding. */
  borrowed: number
  /** The reader's loans past the day they were due back. */
  overdue: number
  /** What the copies are quoted at; null when none of them has a price. */
  value: { amount: number; currency: string } | null
  /** Copies with no quote, which the value leaves out. */
  unpriced: number
  /** How much of each expansion the reader has at least one copy of. */
  sets: { set: string; name: string | null; owned: number; total: number }[]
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
          ...holdingLoan(loan),
          borrower: loan.borrowerName ?? nameOf(loan.borrower),
        })),
      }
    })

    const held = await Loan.query({ client: trx })
      .where('borrowerId', user.id)
      .whereNull('returnedAt')
      .whereHas('collectionItem', (item) =>
        item.whereHas('cardVariant', (variant) => variant.where('cardId', Number(cardId)))
      )
      .preload('lender')
      .preload('collectionItem', (item) => item.preload('cardVariant'))
      .orderBy('lentAt', 'asc')

    const borrowed = held.map((loan) => ({
      ...holdingLoan(loan),
      lender: nameOf(loan.lender),
      variantType: loan.collectionItem?.cardVariant?.variantType ?? 'Standard',
      set: loan.collectionItem?.cardVariant?.set ?? '',
      number: loan.collectionItem?.cardVariant?.number ?? '',
      locale: loan.collectionItem?.locale,
    }))

    const total = rows.reduce((sum, row) => sum + row.quantity, 0)
    const lent = rows.reduce((sum, row) => sum + row.lent, 0)

    return { total, lent, available: total - lent, rows, borrowed }
  }

  /**
   * The reader's collection in figures: what they have, what is out, what it
   * is worth, and how far along each expansion is.
   *
   * The worth is the same quote the card page shows for each printing, times
   * the copies - market where there were sales, the cheapest listing where
   * not - converted at the day's rate. Copies with no quote are counted apart
   * rather than as zero: a total that silently drops a third of a binder reads
   * as an answer and is not one.
   *
   * An expansion is complete card by card, whatever the version or language: a
   * player asking "how much of Ashes do I have" is asking which cards they can
   * put in a deck, and a hyperspace copy is that card as much as the plain one.
   */
  /**
   * How much of one list this person could build, and what the rest costs.
   *
   * Counted by card rather than by printing: a deck does not care whether the
   * three copies are the plain one, a foil and a hyperspace, and a reprint in a
   * later set is the same card. Each name is matched through `cardKey`, the
   * normalisation every list in the app is resolved with.
   *
   * Two shortfalls, because they are two questions. "Do I own enough" counts
   * every copy that is mine, wherever it is; "can I sleeve it up tonight" takes
   * away what is lent out and adds what somebody lent me. The second is why a
   * collection with loans in it needs this at all.
   *
   * The price of a missing copy is the plain printing's, the cheapest way to
   * own the card: nobody completes a deck by buying the hyperspace.
   */
  async coverage(user: User, payload: unknown): Promise<CollectionCoverage> {
    const { cards } = await coverageValidator.validate(payload)
    const trx = transactionService.getTransaction()

    const needed = new Map<string, { name: string; quantity: number }>()
    for (const card of cards) {
      const key = cardKey(card.name)
      if (!key) continue
      const current = needed.get(key)
      needed.set(key, {
        name: current?.name ?? card.name,
        quantity: (current?.quantity ?? 0) + card.quantity,
      })
    }
    const keys = [...needed.keys()]
    if (keys.length === 0) return emptyCoverage()

    const byKey = async (sql: string, bindings: Record<string, unknown>) => {
      const result = await trx.rawQuery(sql, { ...bindings, keys })
      return new Map(
        (result.rows as { key: string; value: string | number | null }[]).map((row) => [
          row.key,
          row.value === null ? null : Number(row.value),
        ])
      )
    }

    const owned = await byKey(
      `select c.key, sum(ci.quantity) as value
       from collection_items ci
       join card_variants v on v.id = ci.card_variant_id
       join cards c on c.id = v.card_id
       where ci.user_id = :user and c.key = any(:keys)
       group by c.key`,
      { user: user.id }
    )
    const onLoan = (side: 'lender_id' | 'borrower_id') =>
      byKey(
        `select c.key, sum(l.quantity) as value
         from loans l
         join collection_items ci on ci.id = l.collection_item_id
         join card_variants v on v.id = ci.card_variant_id
         join cards c on c.id = v.card_id
         where l.${side} = :user and l.returned_at is null and c.key = any(:keys)
         group by c.key`,
        { user: user.id }
      )
    const lent = await onLoan('lender_id')
    const borrowed = await onLoan('borrower_id')
    const prices = await byKey(
      `select c.key, min(coalesce(p.market, p.low, p.mid)) as value
       from cards c
       join card_prices p on p.card_id = c.id and p.variant = 'Standard'
       where c.key = any(:keys)
       group by c.key`,
      {}
    )
    const rate = prices.size > 0 ? await new CurrencyManager().rate() : null
    const money = (amount: number) =>
      rate === null
        ? { amount: Number(amount.toFixed(2)), currency: RATE_BASE }
        : { amount: Number((amount * rate).toFixed(2)), currency: DISPLAY_CURRENCY }

    const rows: CoverageRow[] = keys.map((key) => {
      const { name, quantity } = needed.get(key)!
      const mine = owned.get(key) ?? 0
      const out = lent.get(key) ?? 0
      const held = borrowed.get(key) ?? 0
      const inHand = Math.max(0, mine - out) + held
      const price = prices.get(key) ?? null
      const missing = Math.max(0, quantity - mine)
      return {
        name,
        needed: quantity,
        owned: mine,
        lent: out,
        borrowed: held,
        inHand,
        missing,
        missingNow: Math.max(0, quantity - inHand),
        unitPrice: price === null ? null : money(price),
        missingCost: price === null || missing === 0 ? null : money(price * missing),
      }
    })

    const total = rows.reduce((sum, row) => sum + row.needed, 0)
    const have = rows.reduce((sum, row) => sum + Math.min(row.needed, row.owned), 0)
    const cost = rows.reduce((sum, row) => sum + (row.missingCost ? row.missingCost.amount : 0), 0)

    return {
      rows,
      needed: total,
      owned: have,
      percent: total === 0 ? 0 : Math.round((have / total) * 100),
      missing: total - have,
      missingNow: rows.reduce((sum, row) => sum + row.missingNow, 0),
      lentAway: rows.reduce((sum, row) => sum + Math.max(0, row.missingNow - row.missing), 0),
      missingCost:
        cost > 0
          ? {
              amount: Number(cost.toFixed(2)),
              currency: rate === null ? RATE_BASE : DISPLAY_CURRENCY,
            }
          : null,
      unpricedMissing: rows.filter((row) => row.missing > 0 && row.unitPrice === null).length,
    }
  }

  async summary(user: User): Promise<CollectionSummary> {
    const trx = transactionService.getTransaction()

    const totals = await trx.rawQuery(
      `select count(distinct v.card_id)::int as cards,
              coalesce(sum(ci.quantity), 0)::int as copies,
              coalesce(sum(ci.quantity * coalesce(p.market, p.low, p.mid)), 0)::float as value,
              count(p.id) > 0 as priced,
              coalesce(sum(ci.quantity) filter (
                where coalesce(p.market, p.low, p.mid) is null
              ), 0)::int as unpriced
       from collection_items ci
       join card_variants v on v.id = ci.card_variant_id
       join cards c on c.id = v.card_id
       left join card_prices p on p.card_id = v.card_id and p.variant = ${priceVariantSql('c', 'v')}
       where ci.user_id = ?`,
      [user.id]
    )

    const loans = await trx.rawQuery(
      `select coalesce(sum(quantity) filter (where lender_id = :user), 0)::int as lent,
              coalesce(sum(quantity) filter (where borrower_id = :user), 0)::int as borrowed,
              count(*) filter (where lender_id = :user and due_on < current_date)::int as overdue
       from loans where returned_at is null and (lender_id = :user or borrower_id = :user)`,
      { user: user.id }
    )

    const sets = await trx.rawQuery(
      `select c.set, max(c.set_name) as name, count(*)::int as total,
              count(*) filter (where exists (
                select 1 from collection_items ci
                join card_variants v on v.id = ci.card_variant_id
                where ci.user_id = ? and v.card_id = c.id
              ))::int as owned
       from cards c
       where c.main_set and not ${isTokenSql('c')}
       group by c.set
       order by max(c.set_sort) desc nulls last, c.set`,
      [user.id]
    )

    const row = totals.rows[0]
    const rate = row.priced ? await new CurrencyManager().rate() : null
    const amount = Number(row.value)

    return {
      cards: row.cards,
      copies: row.copies,
      lent: loans.rows[0].lent,
      borrowed: loans.rows[0].borrowed,
      overdue: loans.rows[0].overdue,
      value: !row.priced
        ? null
        : rate === null
          ? { amount: Number(amount.toFixed(2)), currency: RATE_BASE }
          : { amount: Number((amount * rate).toFixed(2)), currency: DISPLAY_CURRENCY },
      unpriced: row.unpriced,
      sets: sets.rows,
    }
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
      byPrinting[`${variantId}:${row.locale ?? ''}`] = total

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
      .if(
        data.locale,
        (query) => query.where('locale', data.locale!),
        (query) => query.whereNull('locale')
      )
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
            locale: data.locale ?? null,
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
      .if(
        data.locale,
        (query) => query.where('locale', data.locale!),
        (query) => query.whereNull('locale')
      )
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
          locale: data.locale ?? null,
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
