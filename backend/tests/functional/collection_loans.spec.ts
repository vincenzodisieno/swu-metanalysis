import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Card from '#models/card'
import { cardKey } from '#constants/cards'

let seq = 0

/** The API answers `{ data }` and the response body is typed as unknown here. */
const dataOf = <T>(body: unknown): T => (body as { data: T }).data

async function person(label: string) {
  return User.create({
    fullName: label,
    email: `${label}-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })
}

async function card(name: string) {
  return Card.create({
    cardUid: `col-${Date.now()}-${seq++}`,
    set: 'ZZZ',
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
  })
}

test.group('Collection', () => {
  test('adding a printing already owned raises the count', async ({ client, assert }) => {
    const owner = await person('owner')
    const printing = await card('Vanquish')
    const body = { cardId: printing.id, locale: 'it', finish: 'hyperspace' }

    await client
      .post('/api/v1/collection')
      .json({ ...body, quantity: 2 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ ...body, quantity: 3 })
      .loginAs(owner)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    const mine = dataOf<{ cardId: number; quantity: number }[]>(list.body()).filter(
      (row) => row.cardId === printing.id
    )

    assert.lengthOf(mine, 1)
    assert.equal(mine[0].quantity, 5)
  })

  test('the same card in another language is a different thing to own', async ({
    client,
    assert,
  }) => {
    const owner = await person('two-tongues')
    const printing = await card('Waylay')

    await client
      .post('/api/v1/collection')
      .json({ cardId: printing.id, locale: 'it', finish: 'standard', quantity: 1 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ cardId: printing.id, locale: 'en', finish: 'standard', quantity: 1 })
      .loginAs(owner)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    assert.lengthOf(
      dataOf<{ cardId: number }[]>(list.body()).filter((row) => row.cardId === printing.id),
      2
    )
  })

  test("somebody else's row cannot be read, changed or deleted", async ({ client, assert }) => {
    const owner = await person('mine')
    const stranger = await person('stranger')
    const printing = await card('Restock')

    const added = await client
      .post('/api/v1/collection')
      .json({ cardId: printing.id, locale: 'en', finish: 'standard', quantity: 1 })
      .loginAs(owner)
    const id = dataOf<{ id: number }>(added.body()).id

    const changed = await client
      .put(`/api/v1/collection/${id}`)
      .json({ quantity: 9 })
      .loginAs(stranger)
    const removed = await client.delete(`/api/v1/collection/${id}`).loginAs(stranger)

    // 404, not 403: see NotYoursException.
    changed.assertStatus(404)
    removed.assertStatus(404)

    const theirs = await client.get('/api/v1/collection').loginAs(stranger)
    assert.isEmpty(dataOf<unknown[]>(theirs.body()))
  })
})

test.group('Loans', () => {
  async function owned(
    client: import('@japa/api-client').ApiClient,
    owner: User,
    quantity: number
  ) {
    const printing = await card('Traitorous')
    const added = await client
      .post('/api/v1/collection')
      .json({ cardId: printing.id, locale: 'it', finish: 'foil', quantity })
      .loginAs(owner)

    return dataOf<{ id: number }>(added.body()).id
  }

  test('lending takes copies out of what is available', async ({ client, assert }) => {
    const owner = await person('lender')
    const friend = await person('borrower')
    const itemId = await owned(client, owner, 4)

    const loan = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: friend.email, quantity: 3 })
      .loginAs(owner)
    loan.assertStatus(200)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    const row = dataOf<{ id: number; quantity: number; lent: number; available: number }[]>(
      list.body()
    ).find((entry) => entry.id === itemId)!

    assert.equal(row.quantity, 4)
    assert.equal(row.lent, 3)
    assert.equal(row.available, 1)
  })

  test('more copies than are free cannot go out', async ({ client }) => {
    const owner = await person('short')
    const friend = await person('hopeful')
    const itemId = await owned(client, owner, 2)

    const response = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: friend.email, quantity: 3 })
      .loginAs(owner)

    response.assertStatus(422)
  })

  test('lending to yourself, or to nobody, is refused the same way', async ({ client, assert }) => {
    const owner = await person('lonely')
    const itemId = await owned(client, owner, 1)

    const toSelf = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: owner.email, quantity: 1 })
      .loginAs(owner)
    const toNobody = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: 'nobody@example.com', quantity: 1 })
      .loginAs(owner)

    toSelf.assertStatus(422)
    toNobody.assertStatus(422)
    // Indistinguishable on purpose; see LoanManager.create.
    const errorsOf = (body: unknown) => (body as { errors: unknown }).errors
    assert.deepEqual(errorsOf(toSelf.body()), errorsOf(toNobody.body()))
  })

  test('copies in someone else hands cannot be deleted or counted away', async ({ client }) => {
    const owner = await person('careful')
    const friend = await person('holder')
    const itemId = await owned(client, owner, 2)

    await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: friend.email, quantity: 2 })
      .loginAs(owner)

    const lowered = await client
      .put(`/api/v1/collection/${itemId}`)
      .json({ quantity: 1 })
      .loginAs(owner)
    const removed = await client.delete(`/api/v1/collection/${itemId}`).loginAs(owner)

    lowered.assertStatus(422)
    removed.assertStatus(422)
  })

  test('a return puts the copies back and keeps the record', async ({ client, assert }) => {
    const owner = await person('patient')
    const friend = await person('returner')
    const itemId = await owned(client, owner, 1)

    const loan = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: friend.email, quantity: 1 })
      .loginAs(owner)
    const loanId = dataOf<{ id: number }>(loan.body()).id

    const returned = await client.post(`/api/v1/loans/${loanId}/returned`).loginAs(owner)
    returned.assertStatus(200)
    assert.isFalse(dataOf<{ open: boolean }>(returned.body()).open)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    const row = dataOf<{ id: number; available: number }[]>(list.body()).find(
      (entry) => entry.id === itemId
    )!
    assert.equal(row.available, 1)

    // The loan is history, not gone.
    const loans = await client.get('/api/v1/loans').loginAs(owner)
    assert.isTrue(dataOf<{ id: number }[]>(loans.body()).some((entry) => entry.id === loanId))
  })

  test('only the owner can record the return', async ({ client }) => {
    const owner = await person('owner-only')
    const friend = await person('not-allowed')
    const itemId = await owned(client, owner, 1)

    const loan = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: friend.email, quantity: 1 })
      .loginAs(owner)

    const response = await client
      .post(`/api/v1/loans/${dataOf<{ id: number }>(loan.body()).id}/returned`)
      .loginAs(friend)

    response.assertStatus(404)
  })

  test('the borrower sees it as something they are holding', async ({ client, assert }) => {
    const owner = await person('gives')
    const friend = await person('holds')
    const itemId = await owned(client, owner, 1)

    await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: friend.email, quantity: 1 })
      .loginAs(owner)

    const mine = await client.get('/api/v1/loans').loginAs(owner)
    const theirs = await client.get('/api/v1/loans').loginAs(friend)

    const first = (body: unknown) => (body as { data: { direction: string }[] }).data[0].direction

    assert.equal(first(mine.body()), 'out')
    assert.equal(first(theirs.body()), 'in')
  })
})
