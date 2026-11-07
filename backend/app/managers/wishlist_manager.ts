import crypto from 'node:crypto'
import { Exception } from '@adonisjs/core/exceptions'
import WishlistShare from '#models/wishlist_share'
import User from '#models/user'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import WishlistItem from '#models/wishlist_item'
import CardManager from '#managers/card_manager'
import CurrencyManager from '#managers/currency_manager'
import { serializeCard, type EntryCardEntry } from '#managers/entry_manager'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'
import { DISPLAY_CURRENCY, RATE_BASE } from '#constants/prices'
import { priceVariantSql } from '#constants/star_wars'
import WishlistGoalManager, { type GoalSummary } from '#managers/wishlist_goal_manager'
import {
  addWishesValidator,
  setWishValidator,
  shareWishlistValidator,
  updateWishValidator,
} from '#validators/wishlist'

type Money = { amount: number; currency: string }

/** The one printing a wish names, as the list draws it. */
export type WishPrinting = {
  id: number
  variantType: string
  set: string
  number: string
  frontArt: string
  backArt: string | null
}

export type WishEntry = {
  id: number
  quantity: number
  /**
   * Copies the reader owns that meet the wish: of the card in any printing for
   * an any-version wish, of that printing alone for one that names it.
   */
  owned: number
  /** What is left to get; zero once the collection has caught up. */
  missing: number
  note: string | null
  source: string | null
  unitPrice: Money | null
  card: EntryCardEntry['card']
  /** Null for "any version". */
  printing: WishPrinting | null
}

/** One row of a shared wishlist: what is still wanted, and what the reader could give. */
export type SharedWish = {
  card: EntryCardEntry['card']
  printing: WishPrinting | null
  missing: number
  unitPrice: Money | null
  /**
   * Copies the person reading the link could hand over - theirs that meet the
   * wish, minus what they have lent out - or null for somebody not signed in.
   */
  yours: number | null
}

export type SharedWishlist = {
  items: SharedWish[]
  goals: GoalSummary[]
  /** Copies still to get, the single cards and the goals together. */
  missing: number
  missingCost: Money | null
  /** Whether the reader is signed in, so the page knows what `yours` means. */
  signedIn: boolean
}

export type Wishlist = {
  /** Only the wishes still short: one the collection has met is nothing to get. */
  items: WishEntry[]
  /** Wishes already met, which the list leaves out. */
  complete: number
  /** Copies still to get, across the list. */
  missing: number
  missingCost: Money | null
  unpriced: number
}

/** What the card page needs: every wish for this card, and what is already owned. */
export type CardWishes = {
  /** Copies of the card owned in any printing. */
  owned: number
  /** The any-version wish, 0 when there is none. */
  any: number
  printings: { cardVariantId: number; quantity: number; owned: number }[]
}

const printingOf = (variant: CardVariant | null): WishPrinting | null =>
  variant
    ? {
        id: variant.id,
        variantType: variant.variantType,
        set: variant.set,
        number: variant.number,
        frontArt: variant.frontArt,
        backArt: variant.backArt,
      }
    : null

/**
 * The cards a reader wants, held against what they already own.
 *
 * A wish is "this many copies in all", so the list answers by itself once the
 * copies arrive: nothing has to be ticked off, because what is missing is the
 * collection's answer, read every time. A wish is for the card in any version
 * unless it names a printing, and then only that printing meets it - a plain
 * copy is not the hyperspace foil somebody is chasing.
 */
export default class WishlistManager {
  async list(user: User): Promise<Wishlist> {
    const trx = transactionService.getTransaction()
    const items = await WishlistItem.query({ client: trx })
      .where('userId', user.id)
      .preload('card', (card) => {
        if (!localeService.isBase()) {
          card.preload('translations', (translations) =>
            translations.where('locale', localeService.get())
          )
        }
      })
      .preload('cardVariant')
      .orderBy('createdAt', 'desc')

    if (items.length === 0) {
      return { items: [], complete: 0, missing: 0, missingCost: null, unpriced: 0 }
    }
    const keys = items.map((item) => item.cardKey)
    const variants = items.flatMap((item) => (item.cardVariantId ? [item.cardVariantId] : []))

    const byKey = await trx.rawQuery<{ rows: { key: string; owned: number }[] }>(
      `select c.key, sum(ci.quantity)::int as owned
       from collection_items ci
       join card_variants v on v.id = ci.card_variant_id
       join cards c on c.id = v.card_id
       where ci.user_id = ? and c.key = any(?)
       group by c.key`,
      [user.id, keys]
    )
    const byVariant = await trx.rawQuery<{ rows: { variant: number; owned: number }[] }>(
      `select card_variant_id as variant, sum(quantity)::int as owned
       from collection_items where user_id = ? and card_variant_id = any(?)
       group by card_variant_id`,
      [user.id, variants]
    )
    const keyPrices = await trx.rawQuery<{ rows: { key: string; price: number }[] }>(
      `select c.key, min(coalesce(p.market, p.low, p.mid))::float as price
       from cards c
       join card_prices p on p.card_id = c.id and p.variant = 'Standard'
       where c.key = any(?)
       group by c.key`,
      [keys]
    )
    // A printing's own price, filed the way the collection's value reads it.
    const variantPrices = await trx.rawQuery<{ rows: { variant: number; price: number }[] }>(
      `select v.id as variant, min(coalesce(p.market, p.low, p.mid))::float as price
       from card_variants v
       join cards c on c.id = v.card_id
       join card_prices p on p.card_id = v.card_id and p.variant = ${priceVariantSql('c', 'v')}
       where v.id = any(?)
       group by v.id`,
      [variants]
    )

    const ownedByKey = new Map(byKey.rows.map((row) => [row.key, Number(row.owned)]))
    const ownedByVariant = new Map(
      byVariant.rows.map((row) => [Number(row.variant), Number(row.owned)])
    )
    const priceByKey = new Map(keyPrices.rows.map((row) => [row.key, Number(row.price)]))
    const priceByVariant = new Map(
      variantPrices.rows.map((row) => [Number(row.variant), Number(row.price)])
    )
    const rate =
      priceByKey.size + priceByVariant.size > 0 ? await new CurrencyManager().rate() : null
    const money = (amount: number): Money =>
      rate === null
        ? { amount: Number(amount.toFixed(2)), currency: RATE_BASE }
        : { amount: Number((amount * rate).toFixed(2)), currency: DISPLAY_CURRENCY }

    const entries = items.map((item): WishEntry => {
      const variant = item.cardVariantId
      const mine = variant
        ? (ownedByVariant.get(variant) ?? 0)
        : (ownedByKey.get(item.cardKey) ?? 0)
      const price = variant ? priceByVariant.get(variant) : priceByKey.get(item.cardKey)
      return {
        id: item.id,
        quantity: item.quantity,
        owned: mine,
        missing: Math.max(0, item.quantity - mine),
        note: item.note,
        source: item.source,
        unitPrice: price === undefined ? null : money(price),
        card: serializeCard(item.card),
        printing: printingOf(item.cardVariant ?? null),
      }
    })

    const cost = entries.reduce(
      (sum, entry) => sum + (entry.unitPrice ? entry.unitPrice.amount * entry.missing : 0),
      0
    )

    const short = entries.filter((entry) => entry.missing > 0)
    return {
      items: short,
      complete: entries.length - short.length,
      missing: entries.reduce((sum, entry) => sum + entry.missing, 0),
      missingCost:
        cost > 0
          ? {
              amount: Number(cost.toFixed(2)),
              currency: rate === null ? RATE_BASE : DISPLAY_CURRENCY,
            }
          : null,
      unpriced: entries.filter((entry) => entry.missing > 0 && !entry.unitPrice).length,
    }
  }

  /** The wishlist's link, if one is out. */
  async shareState(user: User): Promise<{ token: string | null }> {
    const share = await WishlistShare.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .first()
    return { token: share?.token ?? null }
  }

  /**
   * Turns the link on or off. A fresh token every time it is turned on, so a
   * link handed out and withdrawn does not come back to life.
   */
  async share(user: User, payload: unknown): Promise<{ token: string | null }> {
    const { shared } = await shareWishlistValidator.validate(payload)
    const trx = transactionService.getTransaction()
    await WishlistShare.query({ client: trx }).where('userId', user.id).delete()
    if (!shared) return { token: null }

    const share = await WishlistShare.create(
      { userId: user.id, token: crypto.randomBytes(18).toString('base64url') },
      { client: trx }
    )
    return { token: share.token }
  }

  /**
   * A wishlist by its link: only what is still missing, and nothing about
   * whose it is - the link is for whoever it was sent to, who knows already.
   *
   * A signed-in reader also sees how many copies they could hand over, counted
   * the way the wish is: any printing of the card, or the one it names.
   */
  async shared(token: string, reader: User | null): Promise<SharedWishlist> {
    const trx = transactionService.getTransaction()
    const share = await WishlistShare.query({ client: trx }).where('token', token).first()
    if (!share) throw new Exception('No such wishlist', { status: 404 })

    const owner = await User.findOrFail(share.userId, { client: trx })
    const list = await this.list(owner)
    const goals = await new WishlistGoalManager().goals(owner)
    const wanted = list.items.filter((item) => item.missing > 0)
    const giving = reader !== null && reader.id !== owner.id

    const spare = new Map<number, number>()
    if (giving && wanted.length > 0) {
      const rows = await trx.rawQuery<{ rows: { wish: number; available: number }[] }>(
        `with wanted as (
           select w.id, c.key, w.card_variant_id as variant
           from wishlist_items w join cards c on c.id = w.card_id
           where w.id = any(:ids)
         )
         select w.id as wish,
                (coalesce((select sum(ci.quantity) from collection_items ci
                   join card_variants v on v.id = ci.card_variant_id
                   join cards c on c.id = v.card_id
                   where ci.user_id = :reader and c.key = w.key
                     and (w.variant is null or ci.card_variant_id = w.variant)), 0)
                 - coalesce((select sum(l.quantity) from loans l
                   join collection_items ci on ci.id = l.collection_item_id
                   join card_variants v on v.id = ci.card_variant_id
                   join cards c on c.id = v.card_id
                   where l.lender_id = :reader and l.returned_at is null and c.key = w.key
                     and (w.variant is null or ci.card_variant_id = w.variant)), 0)
                )::int as available
         from wanted w`,
        { ids: wanted.map((item) => item.id), reader: reader!.id }
      )
      for (const row of rows.rows) spare.set(Number(row.wish), Math.max(0, Number(row.available)))
    }

    return {
      items: wanted.map((item) => ({
        card: item.card,
        printing: item.printing,
        missing: item.missing,
        unitPrice: item.unitPrice,
        yours: giving ? (spare.get(item.id) ?? 0) : null,
      })),
      goals,
      missing: list.missing + goals.reduce((sum, goal) => sum + goal.missing, 0),
      missingCost: sumMoney([list.missingCost, ...goals.map((goal) => goal.missingCost)]),
      signedIn: reader !== null,
    }
  }

  /** One goal of a shared wishlist, a page at a time; see WishlistGoalManager.sharedMissing. */
  async sharedGoal(token: string, goalId: number | string, reader: User | null, payload: unknown) {
    const trx = transactionService.getTransaction()
    const share = await WishlistShare.query({ client: trx }).where('token', token).first()
    if (!share) throw new Exception('No such wishlist', { status: 404 })
    const owner = await User.findOrFail(share.userId, { client: trx })
    return new WishlistGoalManager().sharedMissing(owner, goalId, reader, payload)
  }

  /** Every wish for one card, for the card's own page. */
  async forCard(user: User, cardId: number | string): Promise<CardWishes> {
    const trx = transactionService.getTransaction()
    const card = await Card.find(Number(cardId), { client: trx })
    if (!card) throw new Exception('Card not found', { status: 404 })

    const items = await WishlistItem.query({ client: trx })
      .where('userId', user.id)
      .where('cardKey', card.key)
    const owned = await trx.rawQuery<{ rows: { variant: number; owned: number }[] }>(
      `select ci.card_variant_id as variant, sum(ci.quantity)::int as owned
       from collection_items ci
       join card_variants v on v.id = ci.card_variant_id
       join cards c on c.id = v.card_id
       where ci.user_id = ? and c.key = ?
       group by ci.card_variant_id`,
      [user.id, card.key]
    )
    const byVariant = new Map(owned.rows.map((row) => [Number(row.variant), Number(row.owned)]))

    return {
      owned: [...byVariant.values()].reduce((sum, count) => sum + count, 0),
      any: items.find((item) => item.cardVariantId === null)?.quantity ?? 0,
      printings: items
        .filter((item) => item.cardVariantId !== null)
        .map((item) => ({
          cardVariantId: item.cardVariantId!,
          quantity: item.quantity,
          owned: byVariant.get(item.cardVariantId!) ?? 0,
        })),
    }
  }

  /** Sets one wish outright - the card in any version, or one printing; zero takes it off. */
  async set(user: User, payload: unknown): Promise<{ quantity: number }> {
    const data = await setWishValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const card = await Card.findOrFail(data.cardId, { client: trx })
    const variantId = data.cardVariantId ?? null

    if (variantId !== null) {
      const variant = await CardVariant.query({ client: trx })
        .where('id', variantId)
        .preload('card')
        .firstOrFail()
      // A printing of another card named alongside this one is a mistake, not a wish.
      if (variant.card.key !== card.key) {
        throw new Exception('That printing is not of this card', { status: 422 })
      }
    }

    const existing = await this.find(user, card.key, variantId)
    if (data.quantity === 0) {
      if (existing) await existing.useTransaction(trx).delete()
      return { quantity: 0 }
    }

    if (existing) {
      await existing
        .merge({
          quantity: data.quantity,
          note: data.note === undefined ? existing.note : data.note,
          source: data.source === undefined ? existing.source : data.source,
        })
        .useTransaction(trx)
        .save()
    } else {
      await WishlistItem.create(
        {
          userId: user.id,
          cardId: card.id,
          cardKey: card.key,
          cardVariantId: variantId,
          quantity: data.quantity,
          note: data.note ?? null,
          source: data.source ?? null,
        },
        { client: trx }
      )
    }
    return { quantity: data.quantity }
  }

  /**
   * What a list is missing, added in one go, as any-version wishes.
   *
   * Raised to the list's count and never lowered: a wish for three that came
   * from one deck is not undone by a second deck that runs two.
   */
  async addMany(
    user: User,
    payload: unknown
  ): Promise<{ added: number; raised: number; unresolved: string[] }> {
    const data = await addWishesValidator.validate(payload)
    const resolved = await new CardManager().resolveByName(data.cards.map((card) => card.name))

    const wanted = new Map<string, { card: Card; quantity: number }>()
    const unresolved: string[] = []
    for (const entry of data.cards) {
      const card = resolved.get(cardKey(entry.name))
      if (!card) {
        unresolved.push(entry.name)
        continue
      }
      const current = wanted.get(card.key)
      wanted.set(card.key, { card, quantity: Math.max(current?.quantity ?? 0, entry.quantity) })
    }

    const { added, raised } = await this.raise(user, wanted, data.source ?? null)
    return { added, raised, unresolved }
  }

  /** Takes off every wish the collection has met, which the list no longer shows. */
  async clearComplete(user: User): Promise<{ removed: number }> {
    const list = await this.list(user)
    const short = new Set(list.items.map((item) => item.id))
    const met = await WishlistItem.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .if(short.size > 0, (query) => query.whereNotIn('id', [...short]))
      .delete()
    return { removed: Number(Array.isArray(met) ? met[0] : met) }
  }

  async update(user: User, id: number | string, payload: unknown): Promise<{ quantity: number }> {
    const data = await updateWishValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const item = await this.mine(user, id)

    if (data.quantity === 0) {
      await item.useTransaction(trx).delete()
      return { quantity: 0 }
    }
    await item
      .merge({ quantity: data.quantity, note: data.note === undefined ? item.note : data.note })
      .useTransaction(trx)
      .save()
    return { quantity: data.quantity }
  }

  async remove(user: User, id: number | string): Promise<void> {
    const item = await this.mine(user, id)
    await item.useTransaction(transactionService.getTransaction()).delete()
  }

  /** Any-version wishes raised to these counts, created where there are none. */
  private async raise(
    user: User,
    wanted: Map<string, { card: Card; quantity: number }>,
    source: string | null
  ): Promise<{ added: number; raised: number; ids: number[] }> {
    if (wanted.size === 0) return { added: 0, raised: 0, ids: [] }
    const existing = await WishlistItem.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .whereNull('cardVariantId')
      .whereIn('cardKey', [...wanted.keys()])
    const current = new Map(existing.map((item) => [item.cardKey, item]))
    return this.upsert(
      user,
      [...wanted].map(([key, { card, quantity }]) => ({
        item: current.get(key),
        card,
        key,
        variant: null,
        quantity,
      })),
      source
    )
  }

  /** Creates what is new and raises what is lower; a higher wish is left alone. */
  private async upsert(
    user: User,
    rows: {
      item: WishlistItem | undefined
      card: Card
      key: string
      variant: number | null
      quantity: number
    }[],
    source: string | null
  ): Promise<{ added: number; raised: number; ids: number[] }> {
    const trx = transactionService.getTransaction()
    let added = 0
    let raised = 0
    const ids: number[] = []
    for (const row of rows) {
      if (!row.item) {
        const created = await WishlistItem.create(
          {
            userId: user.id,
            cardId: row.card.id,
            cardKey: row.key,
            cardVariantId: row.variant,
            quantity: row.quantity,
            note: null,
            source,
          },
          { client: trx }
        )
        ids.push(created.id)
        added += 1
        continue
      }
      ids.push(row.item.id)
      if (row.item.quantity < row.quantity) {
        await row.item.merge({ quantity: row.quantity }).useTransaction(trx).save()
        raised += 1
      }
    }
    return { added, raised, ids }
  }

  private find(user: User, key: string, variantId: number | null) {
    const query = WishlistItem.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .where('cardKey', key)
    return (
      variantId === null
        ? query.whereNull('cardVariantId')
        : query.where('cardVariantId', variantId)
    ).first()
  }

  /** Somebody else's wish is a 404, not a 403: it is not theirs to know it exists. */
  private async mine(user: User, id: number | string): Promise<WishlistItem> {
    const item = await WishlistItem.query({ client: transactionService.getTransaction() })
      .where('id', Number(id))
      .where('userId', user.id)
      .first()
    if (!item) throw new Exception('No such wish', { status: 404 })
    return item
  }
}

/** Prices in one currency added up; null when none of them is a price. */
function sumMoney(prices: (Money | null)[]): Money | null {
  const known = prices.filter((price): price is Money => price !== null)
  if (known.length === 0) return null
  return {
    amount: Number(known.reduce((sum, price) => sum + price.amount, 0).toFixed(2)),
    currency: known[0].currency,
  }
}
