import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import transactionService from '#services/transaction_service'
import CardManager from '#managers/card_manager'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import CollectionItem from '#models/collection_item'
import Loan from '#models/loan'
import WishlistItem from '#models/wishlist_item'
import User from '#models/user'
import { cardKey } from '#constants/cards'
import { PERMISSION_SLUGS } from '#constants/permissions'
import { createUserWithPermission } from './helpers.js'

const SET = 'TGB'
let seq = 0

async function printing(card: Card, uid: string) {
  return CardVariant.create({
    cardId: card.id,
    cardUid: uid,
    set: SET,
    setName: 'Test Gift Box',
    setSort: 999,
    number: '1',
    variantType: 'Gift Box',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    rarity: null,
  })
}

/**
 * The day the feed publishes a set we had been reading from swudb: one printing
 * each way, a reader who only had the swudb one and lent a copy of it, a reader
 * who had both, and a wish on each.
 */
async function seed() {
  seq += 1
  const card = await Card.create({
    cardUid: `handoff-${Date.now()}-${seq}`,
    set: 'TSI',
    number: String(seq),
    name: 'Handoff Card',
    subtitle: 'Of Tests',
    key: cardKey('Handoff Card', 'Of Tests'),
    nameKey: cardKey('Handoff Card'),
    type: 'Unit',
    aspects: [],
    arenas: [],
    traits: [],
    keywords: [],
    text: null,
    cost: 2,
    isUnique: false,
    rarity: 'Common',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    setName: 'Handoff Test Set',
    variantType: 'Standard',
  })
  const old = await printing(card, `swudb-${SET}-1`)
  const fresh = await printing(card, `official-${Date.now()}-${seq}`)

  const only = await createUserWithPermission(PERMISSION_SLUGS.USERS_VIEW)
  const both = await User.create({
    fullName: 'Second Reader',
    email: `handoff-${Date.now()}-${seq}@example.com`,
    password: 'password123',
    roleId: only.roleId,
  })

  const lent = await CollectionItem.create({ userId: only.id, cardVariantId: old.id, quantity: 2 })
  await Loan.create({
    collectionItemId: lent.id,
    lenderId: only.id,
    quantity: 1,
    lentAt: DateTime.now(),
    borrowerName: 'A Friend',
  })
  const fromSwudb = await CollectionItem.create({
    userId: both.id,
    cardVariantId: old.id,
    quantity: 1,
  })
  await Loan.create({
    collectionItemId: fromSwudb.id,
    lenderId: both.id,
    quantity: 1,
    lentAt: DateTime.now(),
    borrowerName: 'A Friend',
  })
  await CollectionItem.create({ userId: both.id, cardVariantId: fresh.id, quantity: 2 })

  const key = cardKey('Handoff Card', 'Of Tests')
  await WishlistItem.create({
    userId: both.id,
    cardId: card.id,
    cardKey: key,
    cardVariantId: old.id,
    quantity: 3,
  })
  await WishlistItem.create({
    userId: both.id,
    cardId: card.id,
    cardKey: key,
    cardVariantId: fresh.id,
    quantity: 1,
  })

  return { old, fresh, only, both }
}

test.group('Handing a swudb set over to the feed', () => {
  test('copies, loans and wishes follow the official printing, and the swudb row goes', async ({
    assert,
  }) => {
    const { old, fresh, only, both } = await seed()

    const trx = await db.transaction()
    try {
      const retired = await transactionService.runWithTrx(trx, () =>
        new CardManager().retireSwudbPrintings([SET])
      )
      assert.equal(retired, 1)

      assert.isNull(await CardVariant.query({ client: trx }).where('id', old.id).first())

      const onlyRows = await CollectionItem.query({ client: trx }).where('user_id', only.id)
      assert.lengthOf(onlyRows, 1)
      assert.equal(onlyRows[0].cardVariantId, fresh.id)
      assert.equal(onlyRows[0].quantity, 2)
      const onlyLoans = await Loan.query({ client: trx }).where(
        'collection_item_id',
        onlyRows[0].id
      )
      assert.lengthOf(onlyLoans, 1)

      // The reader who had both printings has one row, with every copy and both loans.
      const bothRows = await CollectionItem.query({ client: trx }).where('user_id', both.id)
      assert.lengthOf(bothRows, 1)
      assert.equal(bothRows[0].cardVariantId, fresh.id)
      assert.equal(bothRows[0].quantity, 3)
      const bothLoans = await Loan.query({ client: trx }).where(
        'collection_item_id',
        bothRows[0].id
      )
      assert.lengthOf(bothLoans, 1)

      const wishes = await WishlistItem.query({ client: trx }).where('user_id', both.id)
      assert.lengthOf(wishes, 1)
      assert.equal(wishes[0].cardVariantId, fresh.id)
      assert.equal(wishes[0].quantity, 3)
    } finally {
      await trx.rollback()
    }
  })
})
