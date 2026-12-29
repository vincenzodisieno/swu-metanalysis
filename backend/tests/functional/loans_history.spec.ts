import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import User from '#models/user'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import { cardKey } from '#constants/cards'

let seq = 0

const dataOf = <T>(body: unknown): T => (body as { data: T }).data

async function person(label: string) {
  return User.create({
    fullName: label,
    email: `${label}-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })
}

async function printing(name: string) {
  const card = await Card.create({
    cardUid: `hist-${Date.now()}-${seq++}`,
    set: 'QQY',
    number: String(seq),
    name,
    subtitle: null,
    key: cardKey(name),
    nameKey: cardKey(name),
    type: 'Unit',
    aspects: [],
    arenas: [],
    traits: [],
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    variantType: 'Standard',
  })

  const variant = await CardVariant.create({
    cardId: card.id,
    cardUid: card.cardUid!,
    set: 'QQY',
    setName: 'History Set',
    number: card.number,
    variantType: 'Standard',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    rarity: 'Common',
  })

  return { card, variant }
}

async function own(client: ApiClient, owner: User, variantId: number, quantity: number) {
  const added = await client
    .post('/api/v1/collection')
    .json({ cardVariantId: variantId, locale: 'en', quantity })
    .loginAs(owner)
  return dataOf<{ id: number }>(added.body()).id
}

async function lend(client: ApiClient, owner: User, body: Record<string, unknown>) {
  const response = await client.post('/api/v1/loans').json(body).loginAs(owner)
  response.assertStatus(200)
  return dataOf<{ id: number; dueOn: string | null; overdue: boolean }>(response.body())
}

test.group('Loan dates', () => {
  test('a loan past its day is overdue, and one with no day never is', async ({
    client,
    assert,
  }) => {
    const owner = await person('dated')
    const friend = await person('late-friend')
    const { variant } = await printing('Overdue Unit')
    const itemId = await own(client, owner, variant.id, 3)

    const late = await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: friend.email,
      quantity: 1,
      dueOn: DateTime.now().minus({ days: 2 }).toISODate(),
    })
    const open = await lend(client, owner, {
      collectionItemId: itemId,
      borrowerName: 'Somebody Nameless',
      quantity: 1,
    })

    assert.isTrue(late.overdue)
    assert.isFalse(open.overdue)
    assert.isNull(open.dueOn)

    // Moved to next week, it stops being late.
    const moved = await client
      .patch(`/api/v1/loans/${late.id}`)
      .json({ dueOn: DateTime.now().plus({ days: 7 }).toISODate() })
      .loginAs(owner)
    assert.isFalse(dataOf<{ overdue: boolean }>(moved.body()).overdue)
  })

  test('only the lender can move the date', async ({ client }) => {
    const owner = await person('dater')
    const friend = await person('mover')
    const { variant } = await printing('Locked Date Unit')
    const itemId = await own(client, owner, variant.id, 1)
    const loan = await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: friend.email,
      quantity: 1,
    })

    const response = await client
      .patch(`/api/v1/loans/${loan.id}`)
      .json({ dueOn: '2030-01-01' })
      .loginAs(friend)
    response.assertStatus(404)
  })
})

test.group('Partial returns', () => {
  test('returning some copies splits the loan and keeps the rest out', async ({
    client,
    assert,
  }) => {
    const owner = await person('splitter')
    const friend = await person('holder-of-three')
    const { variant } = await printing('Split Unit')
    const itemId = await own(client, owner, variant.id, 3)
    const loan = await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: friend.email,
      quantity: 3,
    })

    const back = await client
      .post(`/api/v1/loans/${loan.id}/returned`)
      .json({ quantity: 2 })
      .loginAs(owner)
    back.assertStatus(200)
    assert.equal(dataOf<{ quantity: number }>(back.body()).quantity, 2)

    const open = await client
      .get('/api/v1/loans')
      .qs({ direction: 'out', status: 'open' })
      .loginAs(owner)
    const stillOut = dataOf<{ id: number; quantity: number }[]>(open.body())
    assert.deepEqual(
      stillOut.map((row) => ({ id: row.id, quantity: row.quantity })),
      [{ id: loan.id, quantity: 1 }]
    )

    const all = await client
      .get('/api/v1/loans')
      .qs({ direction: 'out', status: 'all' })
      .loginAs(owner)
    assert.lengthOf(dataOf<unknown[]>(all.body()), 2)
  })

  test('more back than went out is refused', async ({ client }) => {
    const owner = await person('overcount')
    const friend = await person('overholder')
    const { variant } = await printing('Overcount Unit')
    const itemId = await own(client, owner, variant.id, 2)
    const loan = await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: friend.email,
      quantity: 2,
    })

    const response = await client
      .post(`/api/v1/loans/${loan.id}/returned`)
      .json({ quantity: 3 })
      .loginAs(owner)
    response.assertStatus(422)
  })
})

test.group('People on the other end', () => {
  test('history with one person, from both sides', async ({ client, assert }) => {
    const owner = await person('history-owner')
    const friend = await person('history-friend')
    const { variant: mine } = await printing('Lent Out Unit')
    const { variant: theirs } = await printing('Borrowed In Unit')
    const myItem = await own(client, owner, mine.id, 2)
    const theirItem = await own(client, friend, theirs.id, 1)

    await lend(client, owner, {
      collectionItemId: myItem,
      borrowerEmail: friend.email,
      quantity: 2,
    })
    await lend(client, friend, {
      collectionItemId: theirItem,
      borrowerEmail: owner.email,
      quantity: 1,
    })

    const people = await client.get('/api/v1/loans/counterparts').loginAs(owner)
    const rows = dataOf<{ direction: string; id: number | null; name: string; open: number }[]>(
      people.body()
    )
    assert.deepInclude(
      rows.map(({ direction, id, open }) => ({ direction, id, open })),
      { direction: 'out', id: null, open: 2 }
    )
    assert.deepInclude(
      rows.map(({ direction, id, open }) => ({ direction, id, open })),
      { direction: 'in', id: friend.id, open: 1 }
    )

    const between = async (who: Record<string, unknown>) => {
      const response = await client.get('/api/v1/loans').qs(who).loginAs(owner)
      return dataOf<{ direction: string }[]>(response.body()).map((row) => row.direction)
    }
    assert.deepEqual(await between({ personId: friend.id }), ['in'])
    assert.deepEqual(await between({ personName: friend.email.toUpperCase() }), ['out'])
  })

  test('the borrower sees what they hold on the card itself', async ({ client, assert }) => {
    const owner = await person('card-owner')
    const friend = await person('card-holder')
    const { card, variant } = await printing('Held Unit')
    const itemId = await own(client, owner, variant.id, 1)
    await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: friend.email,
      quantity: 1,
    })

    const holding = await client.get(`/api/v1/collection/cards/${card.id}`).loginAs(friend)
    const data = dataOf<{ rows: unknown[]; borrowed: { lender: string; quantity: number }[] }>(
      holding.body()
    )

    assert.isEmpty(data.rows)
    assert.deepEqual(
      data.borrowed.map(({ lender, quantity }) => ({ lender, quantity })),
      [{ lender: 'card-owner', quantity: 1 }]
    )
  })
})

test.group('Collection summary', () => {
  test('copies, cards, loans and the expansion count', async ({ client, assert }) => {
    const owner = await person('summary-owner')
    const friend = await person('summary-friend')
    const { variant } = await printing('Summary Unit')
    await printing('Summary Missing Unit')
    const itemId = await own(client, owner, variant.id, 3)
    await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: friend.email,
      quantity: 1,
    })

    const response = await client.get('/api/v1/collection/summary').loginAs(owner)
    response.assertStatus(200)
    const summary = dataOf<{
      cards: number
      copies: number
      lent: number
      sets: { set: string; owned: number; total: number }[]
    }>(response.body())

    assert.equal(summary.cards, 1)
    assert.equal(summary.copies, 3)
    assert.equal(summary.lent, 1)
    assert.deepInclude(
      summary.sets.map(({ set, owned, total }) => ({ set, owned, total })),
      { set: 'QQY', owned: 1, total: 2 }
    )
  })
})
