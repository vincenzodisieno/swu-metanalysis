import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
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

/** A card and one printing of it, which is what a collection counts. */
async function printing(name: string, variantType = 'Standard') {
  const card = await Card.create({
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

  return CardVariant.create({
    cardId: card.id,
    cardUid: card.cardUid!,
    set: 'ZZZ',
    setName: 'Zed Set',
    number: card.number,
    variantType,
    frontArt: 'https://example.org/front.png',
    backArt: null,
    rarity: 'Common',
  })
}

test.group('Collection', () => {
  test('adding a printing already owned raises the count', async ({ client, assert }) => {
    const owner = await person('owner')
    const copy = await printing('Vanquish', 'Hyperspace')
    const body = { cardVariantId: copy.id, locale: 'it' }

    await client
      .post('/api/v1/collection')
      .json({ ...body, quantity: 2 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ ...body, quantity: 3 })
      .loginAs(owner)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    const mine = dataOf<{ cardVariantId: number; quantity: number }[]>(list.body()).filter(
      (row) => row.cardVariantId === copy.id
    )

    assert.lengthOf(mine, 1)
    assert.equal(mine[0].quantity, 5)
  })

  test('the same card in another language is a different thing to own', async ({
    client,
    assert,
  }) => {
    const owner = await person('two-tongues')
    const copy = await printing('Waylay')

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'it', quantity: 1 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'en', quantity: 1 })
      .loginAs(owner)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    assert.lengthOf(
      dataOf<{ cardVariantId: number }[]>(list.body()).filter(
        (row) => row.cardVariantId === copy.id
      ),
      2
    )
  })

  test("somebody else's row cannot be read, changed or deleted", async ({ client, assert }) => {
    const owner = await person('mine')
    const stranger = await person('stranger')
    const copy = await printing('Restock')

    const added = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'en', quantity: 1 })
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
    const copy = await printing('Traitorous', 'Weekly Play')
    const added = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'it', quantity })
      .loginAs(owner)

    return dataOf<{ id: number }>(added.body()).id
  }

  test('lending takes copies out of what is available', async ({ client, assert }) => {
    const owner = await person('lender')
    const friend = await person('borrower')
    const itemId = await owned(client, owner, 4)

    const loan = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerId: friend.id, quantity: 3 })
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
      .json({ collectionItemId: itemId, borrowerId: friend.id, quantity: 3 })
      .loginAs(owner)

    response.assertStatus(422)
  })

  test('lending to yourself, or to nobody, is refused', async ({ client }) => {
    const owner = await person('lonely')
    const itemId = await owned(client, owner, 1)

    const toSelf = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerId: owner.id, quantity: 1 })
      .loginAs(owner)
    const toNobody = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerId: 999_999_999, quantity: 1 })
      .loginAs(owner)

    toSelf.assertStatus(422)
    // An id nobody holds is refused by the validator rather than by the manager.
    toNobody.assertStatus(422)
  })

  test('copies in someone else hands cannot be deleted or counted away', async ({ client }) => {
    const owner = await person('careful')
    const friend = await person('holder')
    const itemId = await owned(client, owner, 2)

    await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerId: friend.id, quantity: 2 })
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
      .json({ collectionItemId: itemId, borrowerId: friend.id, quantity: 1 })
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
      .json({ collectionItemId: itemId, borrowerId: friend.id, quantity: 1 })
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
      .json({ collectionItemId: itemId, borrowerId: friend.id, quantity: 1 })
      .loginAs(owner)

    const mine = await client.get('/api/v1/loans').loginAs(owner)
    const theirs = await client.get('/api/v1/loans').loginAs(friend)

    const first = (body: unknown) => (body as { data: { direction: string }[] }).data[0].direction

    assert.equal(first(mine.body()), 'out')
    assert.equal(first(theirs.body()), 'in')
  })
})

test.group('Printings', () => {
  test('a promo and an expansion copy are two things to own', async ({ client, assert }) => {
    const owner = await person('collector')
    const plain = await printing('HK-47')
    // The tournament promo: same card, its own printing, its own art.
    const promo = await CardVariant.create({
      cardId: plain.cardId,
      cardUid: `${plain.cardUid}-promo`,
      set: 'PRM',
      setName: 'Weekly Play Promos',
      number: '1',
      variantType: 'Weekly Play',
      frontArt: 'https://example.org/promo.png',
      backArt: null,
      rarity: 'Rare',
    })

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, locale: 'en', quantity: 1 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: promo.id, locale: 'en', quantity: 1 })
      .loginAs(owner)

    const list = await client.get('/api/v1/collection').loginAs(owner)
    const rows = dataOf<{ variantType: string; card: { frontArt: string } }[]>(list.body())

    assert.lengthOf(rows, 2)
    assert.includeMembers(
      rows.map((row) => row.variantType),
      ['Standard', 'Weekly Play']
    )
    // The promo shows the promo's art, not the expansion's.
    const shown = rows.find((row) => row.variantType === 'Weekly Play')!
    assert.equal(shown.card.frontArt, 'https://example.org/promo.png')
  })

  test('the printings of a card are offered to pick from', async ({ client, assert }) => {
    const reader = await person('picker')
    const plain = await printing('Vanquish')
    await CardVariant.create({
      cardId: plain.cardId,
      cardUid: `${plain.cardUid}-hs`,
      set: 'ZZZ',
      setName: 'Zed Set',
      number: plain.number,
      variantType: 'Hyperspace Foil',
      frontArt: 'https://example.org/hs.png',
      backArt: null,
      rarity: 'Common',
    })

    const response = await client.get(`/api/v1/cards/${plain.cardId}/printings`).loginAs(reader)

    response.assertStatus(200)
    assert.includeMembers(
      dataOf<{ variantType: string }[]>(response.body()).map((row) => row.variantType),
      ['Standard', 'Hyperspace Foil']
    )
  })

  test('the people a card can be lent to are everyone but you', async ({ client, assert }) => {
    const reader = await person('lender-list')
    const other = await person('someone-else')

    const response = await client.get('/api/v1/loans/people').loginAs(reader)
    const people = dataOf<{ id: number; name: string }[]>(response.body())

    assert.isTrue(people.some((row) => row.id === other.id))
    assert.isFalse(people.some((row) => row.id === reader.id))
    // Names only: nobody agreed to show their address to the rest of the site.
    assert.notProperty(people[0], 'email')
  })
})

test.group('Lending to someone with no account', () => {
  async function ownedCopy(client: import('@japa/api-client').ApiClient, owner: User) {
    const copy = await printing('Sabine Wren')
    const added = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'en', quantity: 2 })
      .loginAs(owner)

    return dataOf<{ id: number }>(added.body()).id
  }

  test('a name is enough to record where the cards went', async ({ client, assert }) => {
    const owner = await person('outsider-lender')
    const itemId = await ownedCopy(client, owner)

    const loan = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, borrowerName: 'Marco al negozio', quantity: 1 })
      .loginAs(owner)

    loan.assertStatus(200)
    const body = dataOf<{ borrower: { id: number | null; name: string } }>(loan.body())
    assert.isNull(body.borrower.id)
    assert.equal(body.borrower.name, 'Marco al negozio')

    const list = await client.get('/api/v1/collection').loginAs(owner)
    const row = dataOf<{ id: number; available: number }[]>(list.body()).find(
      (entry) => entry.id === itemId
    )!
    assert.equal(row.available, 1)
  })

  test('naming both a member and an outsider is refused', async ({ client }) => {
    const owner = await person('confused')
    const friend = await person('member')
    const itemId = await ownedCopy(client, owner)

    const response = await client
      .post('/api/v1/loans')
      .json({
        collectionItemId: itemId,
        borrowerId: friend.id,
        borrowerName: 'Also this person',
        quantity: 1,
      })
      .loginAs(owner)

    response.assertStatus(422)
  })

  test('naming nobody at all is refused', async ({ client }) => {
    const owner = await person('vague')
    const itemId = await ownedCopy(client, owner)

    const response = await client
      .post('/api/v1/loans')
      .json({ collectionItemId: itemId, quantity: 1 })
      .loginAs(owner)

    response.assertStatus(422)
  })
})

test.group('Owned counts', () => {
  test('the catalog is told how many of each card and each printing you have', async ({
    client,
    assert,
  }) => {
    const owner = await person('counter')
    const plain = await printing('Vanquish')
    const promo = await CardVariant.create({
      cardId: plain.cardId,
      cardUid: `${plain.cardUid}-wp`,
      set: 'PRM',
      setName: 'Weekly Play Promos',
      number: '9',
      variantType: 'Weekly Play',
      frontArt: 'https://example.org/wp.png',
      backArt: null,
      rarity: 'Rare',
    })

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, locale: 'en', quantity: 3 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: promo.id, locale: 'it', quantity: 1 })
      .loginAs(owner)

    const response = await client.get('/api/v1/collection/owned').loginAs(owner)
    const counts = dataOf<{
      byCard: Record<string, number>
      byVariant: Record<string, number>
    }>(response.body())

    // The card is what a deck needs four of, whichever printing they are.
    assert.equal(counts.byCard[plain.cardId], 4)
    // And by family, which is what one catalog tile stands for.
    assert.equal(
      (counts as unknown as { byFamily: Record<string, number> }).byFamily[
        `${plain.cardId}:Weekly Play`
      ],
      1
    )
    assert.equal(counts.byVariant[plain.id], 3)
    assert.equal(counts.byVariant[promo.id], 1)
  })

  test('somebody else counts nothing of yours', async ({ client, assert }) => {
    const owner = await person('has-cards')
    const stranger = await person('has-none')
    const copy = await printing('Waylay')

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'en', quantity: 2 })
      .loginAs(owner)

    const response = await client.get('/api/v1/collection/owned').loginAs(stranger)
    const counts = dataOf<{ byCard: Record<string, number> }>(response.body())

    assert.isEmpty(counts.byCard)
  })
})

test.group('Setting a count from the catalog', () => {
  test('a printing goes up, down and away', async ({ client, assert }) => {
    const owner = await person('tally')
    const copy = await printing('Restock')
    const at = (quantity: number) =>
      client
        .put(`/api/v1/collection/printings/${copy.id}`)
        .json({ locale: 'en', quantity })
        .loginAs(owner)

    const held = async () => {
      const response = await client.get('/api/v1/collection/owned').loginAs(owner)
      return dataOf<{ byVariant: Record<string, number> }>(response.body()).byVariant[copy.id]
    }

    await at(2)
    assert.equal(await held(), 2)

    await at(1)
    assert.equal(await held(), 1)

    // Zero is an answer, and the row it would leave behind is not one.
    await at(0)
    assert.isUndefined(await held())
  })

  test('it cannot go below what is out on loan', async ({ client }) => {
    const owner = await person('lent-out')
    const friend = await person('holding')
    const copy = await printing('Traitorous')

    const added = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: copy.id, locale: 'en', quantity: 2 })
      .loginAs(owner)
    await client
      .post('/api/v1/loans')
      .json({
        collectionItemId: dataOf<{ id: number }>(added.body()).id,
        borrowerId: friend.id,
        quantity: 2,
      })
      .loginAs(owner)

    const response = await client
      .put(`/api/v1/collection/printings/${copy.id}`)
      .json({ locale: 'en', quantity: 1 })
      .loginAs(owner)

    response.assertStatus(422)
  })
})

test.group('What I have of one card', () => {
  test('every printing, the total, and who is holding some', async ({ client, assert }) => {
    const owner = await person('holder')
    const friend = await person('borrower-of-promo')
    const plain = await printing('Sabine Wren')
    const promo = await CardVariant.create({
      cardId: plain.cardId,
      cardUid: `${plain.cardUid}-wp2`,
      set: 'PRM',
      setName: 'Weekly Play Promos',
      number: '3',
      variantType: 'Weekly Play',
      frontArt: 'https://example.org/wp2.png',
      backArt: null,
      rarity: 'Rare',
    })

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, locale: 'en', quantity: 3 })
      .loginAs(owner)
    const promoRow = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: promo.id, locale: 'it', quantity: 2 })
      .loginAs(owner)

    await client
      .post('/api/v1/loans')
      .json({
        collectionItemId: dataOf<{ id: number }>(promoRow.body()).id,
        borrowerId: friend.id,
        quantity: 1,
      })
      .loginAs(owner)

    const response = await client.get(`/api/v1/collection/cards/${plain.cardId}`).loginAs(owner)
    const holding = dataOf<{
      total: number
      lent: number
      available: number
      rows: { variantType: string; quantity: number; lent: number; loans: { borrower: string }[] }[]
    }>(response.body())

    assert.equal(holding.total, 5)
    assert.equal(holding.lent, 1)
    assert.equal(holding.available, 4)
    assert.lengthOf(holding.rows, 2)

    const wp = holding.rows.find((row) => row.variantType === 'Weekly Play')!
    assert.equal(wp.quantity, 2)
    assert.equal(wp.lent, 1)
    assert.equal(wp.loans[0].borrower, friend.fullName)
  })

  test('a card you have none of answers with nothing rather than an error', async ({
    client,
    assert,
  }) => {
    const reader = await person('empty-handed')
    const copy = await printing('Waylay')

    const response = await client.get(`/api/v1/collection/cards/${copy.cardId}`).loginAs(reader)

    response.assertStatus(200)
    const holding = dataOf<{ total: number; rows: unknown[] }>(response.body())
    assert.equal(holding.total, 0)
    assert.isEmpty(holding.rows)
  })
})

test.group('Counting by what a tile stands for', () => {
  test('a foil inside the Standard family is counted by the Standard tile', async ({
    client,
    assert,
  }) => {
    const owner = await person('foiler')
    const plain = await printing('Ezra Bridger')
    const foil = await CardVariant.create({
      cardId: plain.cardId,
      cardUid: `${plain.cardUid}-foil`,
      set: 'ZZZ',
      setName: 'Zed Set',
      number: plain.number,
      variantType: 'Standard Foil',
      frontArt: 'https://example.org/foil.png',
      backArt: null,
      rarity: 'Common',
    })

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, locale: 'en', quantity: 2 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: foil.id, locale: 'en', quantity: 1 })
      .loginAs(owner)

    const response = await client.get('/api/v1/collection/owned').loginAs(owner)
    const counts = dataOf<{ byFamily: Record<string, number> }>(response.body())

    // The grid shows one Standard tile; three copies sit behind it.
    assert.equal(counts.byFamily[`${plain.cardId}:Standard`], 3)
  })
})

test.group('A card page, one version at a time', () => {
  test('copies are counted per language as well as per printing', async ({ client, assert }) => {
    const owner = await person('polyglot')
    const plain = await printing('Sabine Wren')

    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, locale: 'en', quantity: 2 })
      .loginAs(owner)
    await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, locale: 'it', quantity: 1 })
      .loginAs(owner)

    const response = await client.get('/api/v1/collection/owned').loginAs(owner)
    const counts = dataOf<{
      byVariant: Record<string, number>
      byPrinting: Record<string, number>
    }>(response.body())

    // The total is every language; what +1 moves is one of them.
    assert.equal(counts.byVariant[plain.id], 3)
    assert.equal(counts.byPrinting[`${plain.id}:en`], 2)
    assert.equal(counts.byPrinting[`${plain.id}:it`], 1)
  })

  test('opening the prestige quotes its own finishes, each with its row id', async ({
    client,
    assert,
  }) => {
    const plain = await printing('Grand Inquisitor')
    const prestige = async (variantType: string, suffix: string) =>
      CardVariant.create({
        cardId: plain.cardId,
        cardUid: `${plain.cardUid}-${suffix}`,
        set: 'ZZZ',
        setName: 'Zed Set',
        number: String(900 + seq++),
        variantType,
        frontArt: `https://example.org/${suffix}.png`,
        backArt: null,
        rarity: 'Legendary',
      })
    // Created out of order, so the answer has to put them in order itself.
    const foil = await prestige('Foil Prestige', 'pf')
    const standard = await prestige('Standard Prestige', 'ps')

    const response = await client.get(`/api/v1/cards/${plain.cardId}/prices`).qs({
      printing: 'Prestige',
    })

    response.assertStatus(200)
    const { variants } = dataOf<{ variants: { printingId: number; variant: string }[] }>(
      response.body()
    )
    assert.deepEqual(
      variants.map((row) => [row.printingId, row.variant]),
      [
        [standard.id, 'Standard Prestige'],
        [foil.id, 'Foil Prestige'],
      ]
    )
  })

  test('every printing carries its own back, for the versions a leader has', async ({
    client,
    assert,
  }) => {
    const plain = await printing('Hera Syndulla')
    await plain.merge({ backArt: 'https://example.org/back.png' }).save()

    const response = await client.get(`/api/v1/cards/${plain.cardId}/printings`)

    const rows = dataOf<{ id: number; backArt: string | null }[]>(response.body())
    assert.equal(rows.find((row) => row.id === plain.id)?.backArt, 'https://example.org/back.png')
  })
})

test.group('A copy with no language', () => {
  test('saying nothing records no language, not the site one', async ({ client, assert }) => {
    const owner = await person('unsaid')
    const plain = await printing('Unsaid Unit')

    const added = await client
      .post('/api/v1/collection')
      .json({ cardVariantId: plain.id, quantity: 2 })
      .header('x-locale', 'it')
      .loginAs(owner)
    added.assertStatus(200)
    assert.isNull(dataOf<{ locale: string | null }>(added.body()).locale)

    // Adding again without a language raises the same row rather than writing a second one.
    await client
      .put(`/api/v1/collection/printings/${plain.id}`)
      .json({ locale: null, quantity: 3 })
      .loginAs(owner)
    await client
      .put(`/api/v1/collection/printings/${plain.id}`)
      .json({ quantity: 4 })
      .loginAs(owner)
    await client
      .put(`/api/v1/collection/printings/${plain.id}`)
      .json({ locale: 'en', quantity: 1 })
      .loginAs(owner)

    const response = await client.get('/api/v1/collection/owned').loginAs(owner)
    const counts = dataOf<{
      byVariant: Record<string, number>
      byPrinting: Record<string, number>
    }>(response.body())

    assert.equal(counts.byPrinting[`${plain.id}:`], 4)
    assert.equal(counts.byPrinting[`${plain.id}:en`], 1)
    assert.equal(counts.byVariant[plain.id], 5)
  })
})
