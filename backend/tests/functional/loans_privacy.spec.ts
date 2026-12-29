import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import Loan from '#models/loan'
import User from '#models/user'
import type { LoanCounterpart, LoanEntry } from '#managers/loan_manager'
import { cardKey } from '#constants/cards'

let created = 0

async function person(name: string | null, given: Partial<User> = {}) {
  created += 1
  return User.create({
    fullName: name,
    email: `private-${created}-${Date.now()}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
    ...given,
  })
}

/** Copies of a card of their own, ready to be lent. */
async function copiesOf(client: ApiClient, owner: User) {
  created += 1
  const name = `Private Unit ${created}`
  const printing = {
    cardUid: `private-${Date.now()}-${created}`,
    set: 'QQP',
    number: String(created),
    variantType: 'Standard',
    frontArt: 'https://example.org/front.png',
    backArt: null,
  }
  const card = await Card.create({
    ...printing,
    name,
    subtitle: null,
    key: cardKey(name),
    nameKey: cardKey(name),
    type: 'Unit',
    aspects: [],
    arenas: [],
    traits: [],
    mainSet: true,
  })
  const variant = await CardVariant.create({
    ...printing,
    cardId: card.id,
    setName: 'Private Set',
    rarity: 'Common',
  })
  const added = await client
    .post('/api/v1/collection')
    .json({ cardVariantId: variant.id, locale: 'en', quantity: 9 })
    .loginAs(owner)
  return (added.body() as { data: { id: number } }).data.id
}

async function lend(client: ApiClient, owner: User, body: Record<string, unknown>) {
  const response = await client
    .post('/api/v1/loans')
    .json({ quantity: 1, ...body })
    .loginAs(owner)
  response.assertStatus(200)
  return response.body().data as LoanEntry
}

async function loansOf(client: ApiClient, reader: User) {
  const response = await client.get('/api/v1/loans').loginAs(reader)
  return response.body().data as LoanEntry[]
}

async function peopleOf(client: ApiClient, reader: User) {
  const response = await client.get('/api/v1/loans/counterparts').loginAs(reader)
  return response.body().data as LoanCounterpart[]
}

/** As loans were made before: a member picked by name from the list of everybody. */
async function pickedFromTheList(itemId: number, lender: User, borrower: User) {
  return Loan.create({
    collectionItemId: itemId,
    lenderId: lender.id,
    borrowerId: borrower.id,
    quantity: 1,
    lentAt: DateTime.now().minus({ days: 30 }),
  })
}

test.group('Loans tell nobody who has an account', () => {
  test('there is no list of members to read', async ({ client }) => {
    const reader = await person('Curious')
    const response = await client.get('/api/v1/loans/people').loginAs(reader)
    response.assertStatus(404)
  })

  test('an address with an account and one without get the same answer', async ({
    client,
    assert,
  }) => {
    const owner = await person('Lender')
    const member = await person('Somebody Real')
    const unconfirmed = await person('Not Yet', { emailVerifiedAt: null })
    const itemId = await copiesOf(client, owner)

    for (const address of [member.email, unconfirmed.email, 'nobody-here@example.com']) {
      const loan = await lend(client, owner, { collectionItemId: itemId, borrowerEmail: address })
      assert.deepEqual(loan.borrower, { id: null, name: address })
      assert.notInclude(JSON.stringify(loan), 'Somebody Real')
    }
    for (const { id, name } of await peopleOf(client, owner)) {
      assert.isNull(id)
      assert.include(name, '@example.com')
    }
  })

  test('a guest reads nobody, lends nothing and is lent nothing', async ({ client, assert }) => {
    const guest = await person('Guest', { isGuest: true })
    const owner = await person('Host')
    const itemId = await copiesOf(client, owner)

    const list = await client.get('/api/v1/loans/people').loginAs(guest)
    list.assertStatus(404)
    const lending = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerEmail: owner.email, quantity: 1 })
      .loginAs(guest)
    lending.assertStatus(403)

    // Everybody shares that account: a loan on its page would be read by whoever comes in.
    const loan = await lend(client, owner, { collectionItemId: itemId, borrowerEmail: guest.email })
    assert.deepEqual(loan.borrower, { id: null, name: guest.email })
    assert.isEmpty(await loansOf(client, guest))
  })

  test('asking for one account after the other does not say whose an address is', async ({
    client,
    assert,
  }) => {
    const owner = await person('Prober')
    const member = await person('Probed')
    const itemId = await copiesOf(client, owner)
    await lend(client, owner, { collectionItemId: itemId, borrowerEmail: member.email })

    const response = await client.get('/api/v1/loans').qs({ personId: member.id }).loginAs(owner)
    assert.isEmpty(response.body().data)
  })

  test('an account cannot be lent to by its number', async ({ client }) => {
    const owner = await person('Counter')
    const member = await person('Numbered')
    const itemId = await copiesOf(client, owner)

    const response = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerId: member.id, quantity: 1 })
      .loginAs(owner)
    response.assertStatus(422)
  })

  test('whoever has the account finds the loan, whatever the capitals', async ({
    client,
    assert,
  }) => {
    const owner = await person(null)
    const member = await person('Holder')
    const itemId = await copiesOf(client, owner)
    await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: member.email.toUpperCase(),
    })

    const [held] = await loansOf(client, member)
    assert.equal(held.direction, 'in')
    // A lender with no name is nobody in particular: their address is not a name.
    assert.isNull(held.lender.name)
    assert.notInclude(JSON.stringify(held), owner.email.split('@')[0])
  })

  test("a loan somebody does not recognise leaves their page and nobody else's", async ({
    client,
    assert,
  }) => {
    const owner = await person('Stranger')
    const member = await person('Bothered')
    const other = await person('Bystander')
    const itemId = await copiesOf(client, owner)
    const loan = await lend(client, owner, {
      collectionItemId: itemId,
      borrowerEmail: member.email,
    })
    const before = await loansOf(client, owner)

    const notTheirs = await client.post(`/api/v1/loans/${loan.id}/disown`).loginAs(other)
    notTheirs.assertStatus(404)
    const gone = await client.post(`/api/v1/loans/${loan.id}/disown`).loginAs(member)
    gone.assertStatus(204)

    assert.isEmpty(await loansOf(client, member))
    assert.deepEqual(await loansOf(client, owner), before)
  })

  test("an account that goes away leaves the lender's record as it was", async ({
    client,
    assert,
  }) => {
    const owner = await person('Keeper')
    const member = await person('Leaver')
    const itemId = await copiesOf(client, owner)
    await lend(client, owner, { collectionItemId: itemId, borrowerEmail: member.email })
    const before = await loansOf(client, owner)

    await member.delete()
    assert.deepEqual(await loansOf(client, owner), before)
  })
})

test.group('Lending again to the same person', () => {
  test('an address written before is offered back, and reaches the account again', async ({
    client,
    assert,
  }) => {
    const owner = await person('Regular')
    const member = await person('Friend')
    const itemId = await copiesOf(client, owner)
    await lend(client, owner, { collectionItemId: itemId, borrowerEmail: member.email })

    const [known] = await peopleOf(client, owner)
    assert.equal(known.name, member.email)
    const again = await lend(client, owner, {
      collectionItemId: itemId,
      sameAsLoan: known.lastLoanId,
    })
    assert.equal(again.borrower.name, member.email)
    assert.lengthOf(await loansOf(client, member), 2)
  })

  test('a member picked from the old list is offered by the name they had', async ({
    client,
    assert,
  }) => {
    const owner = await person('Old Lender')
    const member = await person('Old Friend')
    const itemId = await copiesOf(client, owner)
    const loan = await pickedFromTheList(itemId, owner, member)

    const [known] = await peopleOf(client, owner)
    assert.equal(known.name, 'Old Friend')
    assert.equal(known.lastLoanId, loan.id)
    assert.notInclude(JSON.stringify(known), member.email)

    await lend(client, owner, { collectionItemId: itemId, sameAsLoan: known.lastLoanId })
    assert.lengthOf(await loansOf(client, member), 2)
  })

  test('a member who never gave a name has none here', async ({ client, assert }) => {
    const owner = await person('Discreet Lender')
    const member = await person(null)
    const itemId = await copiesOf(client, owner)
    await pickedFromTheList(itemId, owner, member)

    const [loan] = await loansOf(client, owner)
    assert.isNull(loan.borrower.name)
  })

  test("nobody lends on the strength of somebody else's loan", async ({ client }) => {
    const owner = await person('First')
    const thief = await person('Second')
    const loan = await pickedFromTheList(
      await copiesOf(client, owner),
      owner,
      await person('Third')
    )

    const response = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: await copiesOf(client, thief), sameAsLoan: loan.id, quantity: 1 })
      .loginAs(thief)
    response.assertStatus(404)
  })
})
