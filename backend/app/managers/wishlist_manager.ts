import crypto from 'node:crypto'
import { Exception } from '@adonisjs/core/exceptions'
import WishlistShare from '#models/wishlist_share'
import User from '#models/user'
import Card from '#models/card'
import WishlistItem from '#models/wishlist_item'
import CardManager from '#managers/card_manager'
import CurrencyManager from '#managers/currency_manager'
import { serializeCard, type EntryCardEntry } from '#managers/entry_manager'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'
import { DISPLAY_CURRENCY, RATE_BASE } from '#constants/prices'
import {
  addWishesValidator,
  setWishValidator,
  shareWishlistValidator,
  updateWishValidator,
} from '#validators/wishlist'

type Money = { amount: number; currency: string }

export type WishEntry = {
  id: number
  quantity: number
  /** Copies of the card the reader owns, any printing, any language. */
  owned: number
  /** What is left to get; zero once the collection has caught up. */
  missing: number
  note: string | null
  source: string | null
  unitPrice: Money | null
  card: EntryCardEntry['card']
}

/** One row of a shared wishlist: what is still wanted, and what the reader could give. */
export type SharedWish = {
  card: EntryCardEntry['card']
  missing: number
  unitPrice: Money | null
  /**
   * Copies the person reading the link could hand over - theirs, minus what
   * they have lent out - or null for somebody not signed in.
   */
  yours: number | null
}

export type SharedWishlist = {
  items: SharedWish[]
  missing: number
  missingCost: Money | null
  /** Whether the reader is signed in, so the page knows what `yours` means. */
  signedIn: boolean
}

export type Wishlist = {
  items: WishEntry[]
  /** Copies still to get, across the list. */
  missing: number
  missingCost: Money | null
  unpriced: number
}

/**
 * The cards a reader wants, held against what they already own.
 *
 * A wish is "this many copies in all", so the list answers by itself once the
 * copies arrive: nothing has to be ticked off, because what is missing is the
 * collection's answer, read every time.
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
      .orderBy('createdAt', 'desc')

    if (items.length === 0) return { items: [], missing: 0, missingCost: null, unpriced: 0 }
    const keys = items.map((item) => item.cardKey)

    const owned = await trx.rawQuery<{ rows: { key: string; owned: number }[] }>(
      `select c.key, sum(ci.quantity)::int as owned
       from collection_items ci
       join card_variants v on v.id = ci.card_variant_id
       join cards c on c.id = v.card_id
       where ci.user_id = ? and c.key = any(?)
       group by c.key`,
      [user.id, keys]
    )
    const prices = await trx.rawQuery<{ rows: { key: string; price: number }[] }>(
      `select c.key, min(coalesce(p.market, p.low, p.mid))::float as price
       from cards c
       join card_prices p on p.card_id = c.id and p.variant = 'Standard'
       where c.key = any(?)
       group by c.key`,
      [keys]
    )
    const ownedBy = new Map(owned.rows.map((row) => [row.key, Number(row.owned)]))
    const priceBy = new Map(prices.rows.map((row) => [row.key, Number(row.price)]))
    const rate = priceBy.size > 0 ? await new CurrencyManager().rate() : null
    const money = (amount: number): Money =>
      rate === null
        ? { amount: Number(amount.toFixed(2)), currency: RATE_BASE }
        : { amount: Number((amount * rate).toFixed(2)), currency: DISPLAY_CURRENCY }

    const entries = items.map((item): WishEntry => {
      const mine = ownedBy.get(item.cardKey) ?? 0
      const price = priceBy.get(item.cardKey)
      return {
        id: item.id,
        quantity: item.quantity,
        owned: mine,
        missing: Math.max(0, item.quantity - mine),
        note: item.note,
        source: item.source,
        unitPrice: price === undefined ? null : money(price),
        card: serializeCard(item.card),
      }
    })

    const cost = entries.reduce(
      (sum, entry) => sum + (entry.unitPrice ? entry.unitPrice.amount * entry.missing : 0),
      0
    )

    return {
      // Still to get first: a wish already met is history, kept so it can be raised.
      items: entries.sort((a, b) => Number(b.missing > 0) - Number(a.missing > 0)),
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
   * A signed-in reader also sees how many copies of each card they could hand
   * over, which is what somebody opening a friend's wishlist is there to find
   * out.
   */
  async shared(token: string, reader: User | null): Promise<SharedWishlist> {
    const trx = transactionService.getTransaction()
    const share = await WishlistShare.query({ client: trx }).where('token', token).first()
    if (!share) throw new Exception('No such wishlist', { status: 404 })

    const owner = await User.findOrFail(share.userId, { client: trx })
    const list = await this.list(owner)
    const wanted = list.items.filter((item) => item.missing > 0)

    const yours = new Map<number, number>()
    if (reader && reader.id !== owner.id && wanted.length > 0) {
      const ids = wanted.flatMap((item) => (item.card ? [item.card.id] : []))
      const rows = await trx.rawQuery<{ rows: { card_id: number; available: number }[] }>(
        `with wanted as (select id, key from cards where id = any(:ids))
         select w.id as card_id,
                (coalesce((select sum(ci.quantity) from collection_items ci
                   join card_variants v on v.id = ci.card_variant_id
                   join cards c on c.id = v.card_id
                   where ci.user_id = :reader and c.key = w.key), 0)
                 - coalesce((select sum(l.quantity) from loans l
                   join collection_items ci on ci.id = l.collection_item_id
                   join card_variants v on v.id = ci.card_variant_id
                   join cards c on c.id = v.card_id
                   where l.lender_id = :reader and l.returned_at is null and c.key = w.key), 0)
                )::int as available
         from wanted w`,
        { ids, reader: reader.id }
      )
      for (const row of rows.rows) yours.set(row.card_id, Math.max(0, Number(row.available)))
    }

    return {
      items: wanted.map((item) => ({
        card: item.card,
        missing: item.missing,
        unitPrice: item.unitPrice,
        yours:
          reader && reader.id !== owner.id
            ? item.card
              ? (yours.get(item.card.id) ?? 0)
              : 0
            : null,
      })),
      missing: list.missing,
      missingCost: list.missingCost,
      signedIn: reader !== null,
    }
  }

  /** How many copies of one card the reader wants, for the card's own page. */
  async forCard(user: User, cardId: number | string): Promise<{ quantity: number }> {
    const card = await Card.find(Number(cardId), { client: transactionService.getTransaction() })
    if (!card) throw new Exception('Card not found', { status: 404 })
    const item = await WishlistItem.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .where('cardKey', card.key)
      .first()
    return { quantity: item?.quantity ?? 0 }
  }

  /** Sets the wish for one card outright; zero takes it off the list. */
  async set(user: User, payload: unknown): Promise<{ quantity: number }> {
    const data = await setWishValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const card = await Card.findOrFail(data.cardId, { client: trx })

    const existing = await WishlistItem.query({ client: trx })
      .where('userId', user.id)
      .where('cardKey', card.key)
      .first()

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
   * What a list is missing, added in one go.
   *
   * Raised to the list's count and never lowered: a wish for three that came
   * from one deck is not undone by a second deck that runs two.
   */
  async addMany(
    user: User,
    payload: unknown
  ): Promise<{ added: number; raised: number; unresolved: string[] }> {
    const data = await addWishesValidator.validate(payload)
    const trx = transactionService.getTransaction()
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

    const existing = await WishlistItem.query({ client: trx })
      .where('userId', user.id)
      .whereIn('cardKey', [...wanted.keys()])
    const byKey = new Map(existing.map((item) => [item.cardKey, item]))

    let added = 0
    let raised = 0
    for (const [key, { card, quantity }] of wanted) {
      const item = byKey.get(key)
      if (!item) {
        await WishlistItem.create(
          {
            userId: user.id,
            cardId: card.id,
            cardKey: key,
            quantity,
            note: null,
            source: data.source ?? null,
          },
          { client: trx }
        )
        added += 1
      } else if (item.quantity < quantity) {
        await item.merge({ quantity }).useTransaction(trx).save()
        raised += 1
      }
    }

    return { added, raised, unresolved }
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
