import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import User from '#models/user'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import CollectionItem from '#models/collection_item'
import { cardKey } from '#constants/cards'
import { encodeListQuery } from '#constants/list_query'

/** A set code no real expansion uses, so the lookups read only these cards. */
const SET = 'QQW'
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

async function card(name: string, type = 'Unit', subtitle: string | null = null) {
  seq += 1
  const row = await Card.create({
    cardUid: `decks-${Date.now()}-${seq}`,
    set: SET,
    number: String(seq),
    name,
    subtitle,
    key: cardKey(name, subtitle),
    nameKey: cardKey(name),
    type,
    aspects: ['Command'],
    arenas: [],
    traits: [],
    rarity: type === 'Base' ? 'Rare' : 'Common',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    variantType: 'Standard',
  })
  const variant = await CardVariant.create({
    cardId: row.id,
    cardUid: row.cardUid!,
    set: SET,
    setName: 'Decks Set',
    number: row.number,
    variantType: 'Standard',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    rarity: 'Common',
  })
  return { card: row, variant }
}

/** A list of the made-up cards, as the text most sites copy out. */
async function sampleList() {
  const leader = await card(`Walker ${Date.now()}`, 'Leader', 'Of Test')
  const base = await card(`Test Fortress ${Date.now()}`, 'Base')
  const unit = await card(`Test Trooper ${Date.now()}`)
  const text = [
    'Leader',
    `1 ${leader.card.name} | Of Test`,
    'Base',
    `1 ${base.card.name}`,
    'Deck',
    `3 ${unit.card.name}`,
  ].join('\n')
  return { leader, base, unit, text }
}

async function analyze(client: ApiClient, source: string) {
  return client.post('/api/v1/decks/analyze').json({ source })
}

test.group('Importing a list', () => {
  test('a text list is read, its leader and base named', async ({ client, assert }) => {
    const { leader, base, unit, text } = await sampleList()
    const response = await analyze(client, text)
    response.assertStatus(200)
    const analysis = dataOf<{
      leader: { card: { id: number } | null }
      base: { card: { id: number } | null }
      main: { name: string; quantity: number; swudbId: string | null }[]
      problems: string[]
    }>(response.body())

    assert.equal(analysis.leader.card?.id, leader.card.id)
    assert.equal(analysis.base.card?.id, base.card.id)
    assert.deepEqual(
      analysis.main.map((slot) => [slot.quantity, slot.swudbId]),
      [[3, `${SET}_${unit.card.number.padStart(3, '0')}`]]
    )
    // Three cards is no deck, and the page says so instead of comparing it.
    assert.include(analysis.problems, 'main_short')
  })

  test('swudb JSON and bare lines find the same cards', async ({ client, assert }) => {
    const { leader, base, unit } = await sampleList()
    const id = (row: Card) => `${SET}_${row.number.padStart(3, '0')}`
    const json = await analyze(
      client,
      JSON.stringify({
        leader: { id: id(leader.card), count: 1 },
        base: { id: id(base.card), count: 1 },
        deck: [{ id: id(unit.card), count: 2 }],
        sideboard: [],
      })
    )
    json.assertStatus(200)
    assert.equal(dataOf<{ main: { name: string }[] }>(json.body()).main[0].name, unit.card.name)

    // No headings: the leader and the base are recognised by their type.
    const bare = await analyze(
      client,
      [`1 ${leader.card.name} | Of Test`, `1 ${base.card.name}`, `2 ${unit.card.name}`].join('\n')
    )
    const read = dataOf<{ leader: { card: { id: number } }; main: unknown[] }>(bare.body())
    assert.equal(read.leader.card.id, leader.card.id)
    assert.lengthOf(read.main, 1)
  })

  test('lines that name no card are refused', async ({ client }) => {
    const response = await analyze(client, 'hello\nworld')
    response.assertStatus(422)
  })
})

test.group('Saved lists', () => {
  test('saved, shared by link, withdrawn, and private to their owner', async ({
    client,
    assert,
  }) => {
    const owner = await person('deck-owner')
    const stranger = await person('deck-stranger')
    const { text } = await sampleList()

    const saved = await client
      .post('/api/v1/saved-decks')
      .json({ name: 'My list', source: text })
      .loginAs(owner)
    saved.assertStatus(200)
    const id = dataOf<{ id: number; mainCount: number }>(saved.body()).id
    assert.equal(dataOf<{ mainCount: number }>(saved.body()).mainCount, 3)

    const theirs = await client.get(`/api/v1/saved-decks/${id}`).loginAs(stranger)
    theirs.assertStatus(404)

    const shared = await client
      .post(`/api/v1/saved-decks/${id}/share`)
      .json({ shared: true })
      .loginAs(owner)
    const token = dataOf<{ shareToken: string }>(shared.body()).shareToken
    assert.isString(token)

    const open = await client.get(`/api/v1/decks/shared/${token}`)
    open.assertStatus(200)
    assert.equal(dataOf<{ name: string }>(open.body()).name, 'My list')

    await client.post(`/api/v1/saved-decks/${id}/share`).json({ shared: false }).loginAs(owner)
    const closed = await client.get(`/api/v1/decks/shared/${token}`)
    closed.assertStatus(404)
  })
})

test.group('Wishlist and coverage', () => {
  test('a wish shrinks as the copies arrive, and is raised, never lowered, in bulk', async ({
    client,
    assert,
  }) => {
    const reader = await person('wisher')
    const { card: wanted, variant } = await card(`Wanted Unit ${Date.now()}`)

    await client
      .post('/api/v1/wishlist/many')
      .json({ cards: [{ name: wanted.name, quantity: 3 }], source: 'A deck' })
      .loginAs(reader)
    await client
      .post('/api/v1/wishlist/many')
      .json({ cards: [{ name: wanted.name, quantity: 1 }] })
      .loginAs(reader)
    await CollectionItem.create({
      userId: reader.id,
      cardVariantId: variant.id,
      locale: null,
      quantity: 2,
      note: null,
    })

    const list = await client.get('/api/v1/wishlist').loginAs(reader)
    const items = dataOf<{ items: { quantity: number; owned: number; missing: number }[] }>(
      list.body()
    ).items
    assert.deepEqual(
      items.map(({ quantity, owned, missing }) => ({ quantity, owned, missing })),
      [{ quantity: 3, owned: 2, missing: 1 }]
    )
  })

  test('coverage counts owned copies and the ones lent away', async ({ client, assert }) => {
    const reader = await person('coverer')
    const friend = await person('cover-friend')
    const { card: unit, variant } = await card(`Covered Unit ${Date.now()}`)
    const { card: other } = await card(`Uncovered Unit ${Date.now()}`)

    const item = await CollectionItem.create({
      userId: reader.id,
      cardVariantId: variant.id,
      locale: null,
      quantity: 3,
      note: null,
    })
    await client
      .post('/api/v1/loans')
      .json({ collectionItemId: item.id, borrowerId: friend.id, quantity: 1 })
      .loginAs(reader)

    const response = await client
      .post('/api/v1/collection/coverage')
      .json({
        cards: [
          { name: unit.name, quantity: 3 },
          { name: other.name, quantity: 2 },
        ],
      })
      .loginAs(reader)
    response.assertStatus(200)
    const coverage = dataOf<{
      needed: number
      owned: number
      missing: number
      missingNow: number
      lentAway: number
    }>(response.body())

    assert.deepInclude(coverage, { needed: 5, owned: 3, missing: 2, missingNow: 3, lentAway: 1 })
  })
})

test.group('A shared wishlist', () => {
  test('shows what is missing, and to a signed-in reader what they could give', async ({
    client,
    assert,
  }) => {
    const owner = await person('wish-sharer')
    const friend = await person('wish-friend')
    const { card: wanted, variant } = await card(`Shared Wish ${Date.now()}`)
    const { card: met, variant: metVariant } = await card(`Met Wish ${Date.now()}`)

    await client
      .post('/api/v1/wishlist/many')
      .json({
        cards: [
          { name: wanted.name, quantity: 3 },
          { name: met.name, quantity: 1 },
        ],
      })
      .loginAs(owner)
    await CollectionItem.create({
      userId: owner.id,
      cardVariantId: metVariant.id,
      locale: null,
      quantity: 1,
      note: null,
    })
    await CollectionItem.create({
      userId: friend.id,
      cardVariantId: variant.id,
      locale: null,
      quantity: 2,
      note: null,
    })

    const shared = await client.post('/api/v1/wishlist/share').json({ shared: true }).loginAs(owner)
    const token = dataOf<{ token: string }>(shared.body()).token

    const anonymous = await client.get(`/api/v1/wishlists/shared/${token}`)
    anonymous.assertStatus(200)
    const open = dataOf<{ items: { missing: number; yours: number | null }[] }>(anonymous.body())
    // The wish already met is not shown: the link is for what is still wanted.
    assert.deepEqual(open.items, [{ ...open.items[0], missing: 3, yours: null }])

    const asFriend = await client.get(`/api/v1/wishlists/shared/${token}`).loginAs(friend)
    assert.equal(dataOf<{ items: { yours: number }[] }>(asFriend.body()).items[0].yours, 2)

    await client.post('/api/v1/wishlist/share').json({ shared: false }).loginAs(owner)
    const gone = await client.get(`/api/v1/wishlists/shared/${token}`)
    gone.assertStatus(404)
  })
})

test.group('Wishes by printing and by catalog view', () => {
  test('a wish for one printing is met only by that printing', async ({ client, assert }) => {
    const reader = await person('printing-wisher')
    const { card: wanted, variant: plain } = await card(`Printing Wish ${Date.now()}`)
    const foil = await CardVariant.create({
      cardId: wanted.id,
      cardUid: `${wanted.cardUid}-foil`,
      set: SET,
      setName: 'Decks Set',
      number: String(Number(wanted.number) + 500),
      variantType: 'Hyperspace Foil',
      frontArt: 'https://example.org/foil.png',
      backArt: null,
      rarity: 'Common',
    })

    await client
      .put('/api/v1/wishlist')
      .json({ cardId: wanted.id, cardVariantId: foil.id, quantity: 1 })
      .loginAs(reader)
    await client.put('/api/v1/wishlist').json({ cardId: wanted.id, quantity: 3 }).loginAs(reader)
    await CollectionItem.create({
      userId: reader.id,
      cardVariantId: plain.id,
      locale: null,
      quantity: 3,
      note: null,
    })

    const list = await client.get('/api/v1/wishlist').loginAs(reader)
    const items = dataOf<{ items: { printing: { id: number } | null; missing: number }[] }>(
      list.body()
    ).items
    // Three plain copies meet "three in any version" and do nothing for the foil.
    assert.deepEqual(
      items.map((item) => [item.printing?.id ?? null, item.missing]).sort(),
      [
        [foil.id, 1],
        [null, 0],
      ].sort()
    )
  })

  test('a catalog view goes in whole, a playset each, raised and never lowered', async ({
    client,
    assert,
  }) => {
    const reader = await person('catalog-wisher')
    const { card: unit } = await card(`Catalog Unit ${Date.now()}`)
    const { card: leader } = await card(`Catalog Leader ${Date.now()}`, 'Leader', 'Of Wishes')
    await client.put('/api/v1/wishlist').json({ cardId: unit.id, quantity: 4 }).loginAs(reader)

    const added = await client
      .post('/api/v1/wishlist/catalog')
      .json({
        mode: 'playset',
        q: encodeListQuery({ filters: [{ field: 'set', operator: 'eq', value: SET }], sort: [] }),
      })
      .loginAs(reader)
    added.assertStatus(200)

    const list = await client.get('/api/v1/wishlist').loginAs(reader)
    const byCard = new Map(
      dataOf<{ items: { card: { id: number }; quantity: number }[] }>(list.body()).items.map(
        (item) => [item.card.id, item.quantity]
      )
    )
    assert.equal(byCard.get(leader.id), 1)
    // Already wanted four: a playset of three does not lower it.
    assert.equal(byCard.get(unit.id), 4)
  })
})

test.group('Catalog wishes by version and by printing', () => {
  test('each version is its printing, each printing every finish', async ({ client, assert }) => {
    const reader = await person('finish-wisher')
    const { card: unit, variant: plain } = await card(`Finish Unit ${Date.now()}`)
    const foil = await CardVariant.create({
      cardId: unit.id,
      cardUid: `${unit.cardUid}-sf`,
      set: SET,
      setName: 'Decks Set',
      number: String(Number(unit.number) + 700),
      variantType: 'Standard Foil',
      frontArt: 'https://example.org/sf.png',
      backArt: null,
      rarity: 'Common',
    })
    const scope = encodeListQuery({
      filters: [
        { field: 'set', operator: 'eq', value: SET },
        { field: 'name', operator: 'contains', value: 'Finish Unit' },
      ],
      sort: [],
    })
    const printings = async () => {
      const list = await client.get('/api/v1/wishlist').loginAs(reader)
      return dataOf<{ items: { printing: { id: number } | null }[] }>(list.body())
        .items.map((item) => item.printing?.id ?? null)
        .sort()
    }

    await client
      .post('/api/v1/wishlist/catalog')
      .json({ mode: 'version', q: scope })
      .loginAs(reader)
    assert.deepEqual(await printings(), [plain.id])

    await client
      .post('/api/v1/wishlist/catalog')
      .json({ mode: 'printing', q: scope })
      .loginAs(reader)
    assert.deepEqual(await printings(), [plain.id, foil.id].sort())
  })
})
