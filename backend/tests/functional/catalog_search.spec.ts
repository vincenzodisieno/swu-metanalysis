import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Card from '#models/card'
import CardTranslation from '#models/card_translation'
import CardVariant from '#models/card_variant'
import CollectionItem from '#models/collection_item'
import { cardKey } from '#constants/cards'
import { encodeListQuery, type ListFilter } from '#constants/list_query'

/** A set code no real expansion uses, so every assertion reads only these cards. */
const SET = 'QQZ'

let seq = 0

type Shape = Partial<{
  name: string
  subtitle: string | null
  text: string | null
  type: string
  aspects: string[]
  arenas: string[]
  traits: string[]
  keywords: string[]
  cost: number | null
  isUnique: boolean
}>

async function printing(shape: Shape = {}) {
  seq += 1
  const name = shape.name ?? `Catalog Card ${seq}`
  const card = await Card.create({
    cardUid: `catalog-${Date.now()}-${seq}`,
    set: SET,
    number: String(seq),
    name,
    subtitle: shape.subtitle ?? null,
    key: cardKey(name, shape.subtitle ?? undefined),
    nameKey: cardKey(name),
    type: shape.type ?? 'Unit',
    aspects: shape.aspects ?? [],
    arenas: shape.arenas ?? ['Ground'],
    traits: shape.traits ?? [],
    keywords: shape.keywords ?? [],
    text: shape.text ?? null,
    cost: shape.cost ?? null,
    isUnique: shape.isUnique ?? false,
    rarity: 'Common',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    setName: 'Catalog Test Set',
    variantType: 'Standard',
  })

  const variant = await CardVariant.create({
    cardId: card.id,
    cardUid: card.cardUid!,
    set: SET,
    setName: 'Catalog Test Set',
    number: card.number,
    variantType: 'Standard',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    rarity: 'Common',
  })

  return { card, variant }
}

/** The ids the catalog answers with, inside the test set only. */
async function found(
  client: any,
  query: { search?: string; filters?: ListFilter[]; collection?: string },
  options: { locale?: string; user?: User } = {}
): Promise<number[]> {
  let request = client.get('/api/v1/cards').qs({
    perPage: 100,
    ...(query.search ? { search: query.search } : {}),
    ...(query.collection ? { collection: query.collection } : {}),
    q: encodeListQuery({
      filters: [{ field: 'set', operator: 'eq', value: SET }, ...(query.filters ?? [])],
      sort: [],
    }),
  })
  if (options.locale) request = request.header('x-locale', options.locale)
  if (options.user) request = request.loginAs(options.user)

  const response = await request
  response.assertStatus(200)
  return (response.body().data as { id: number }[]).map((row) => row.id).sort((a, b) => a - b)
}

test.group('Catalog search', () => {
  test('a word printed only in the rules text finds the card', async ({ client, assert }) => {
    const { card } = await printing({ text: 'Deal 3 damage to a zygomorphic unit.' })
    await printing({ text: 'Draw a card.' })

    assert.deepEqual(await found(client, { search: 'zygomorphic' }), [card.id])
  })

  test('the translated name and text find it too, in any interface language', async ({
    client,
    assert,
  }) => {
    const { card } = await printing({ name: 'Vanquishing Test', text: 'Defeat a unit.' })
    await CardTranslation.create({
      cardId: card.id,
      locale: 'it',
      name: 'Annientamento Prova',
      text: 'Sconfiggi 1 unità non leader.',
      traits: [],
      arenas: [],
    })

    assert.deepEqual(await found(client, { search: 'annientamento' }), [card.id])
    // Read in English, searched in Italian: the reader remembers the name they learned.
    assert.deepEqual(await found(client, { search: 'sconfiggi' }), [card.id])
    assert.deepEqual(await found(client, { search: 'sconfiggi' }, { locale: 'it' }), [card.id])
  })

  test('accents and curly quotes are not needed to match', async ({ client, assert }) => {
    const { card } = await printing({ text: 'Give a unit +1/+1 for this phase.' })
    await CardTranslation.create({
      cardId: card.id,
      locale: 'it',
      text: 'Fornisci a un’unità +1/+1 per questa fase.',
      traits: [],
      arenas: [],
    })

    assert.deepEqual(await found(client, { search: "un'unita" }), [card.id])
  })

  test('every word has to match, not any of them', async ({ client, assert }) => {
    const { card } = await printing({ text: 'Sentinel. When played: heal 2 damage.' })
    await printing({ text: 'Sentinel. When defeated: draw a card.' })

    assert.deepEqual(await found(client, { search: 'sentinel heal' }), [card.id])
  })

  test('the set and number in the corner of a card find that printing', async ({
    client,
    assert,
  }) => {
    const { card } = await printing()
    await printing()

    assert.deepEqual(await found(client, { search: `${SET} ${card.number}` }), [card.id])
    assert.deepEqual(await found(client, { search: `${SET.toLowerCase()}0${card.number}` }), [
      card.id,
    ])
  })

  test('a search with nothing in it is no search at all', async ({ client, assert }) => {
    await printing()
    await printing()

    assert.lengthOf(await found(client, { search: '   ' }), 2)
  })
})

test.group('Catalog filters', () => {
  test('traits narrow to cards carrying all of them', async ({ client, assert }) => {
    const both = await printing({ traits: ['Mandalorian', 'Rebel'] })
    await printing({ traits: ['Mandalorian'] })

    const ids = await found(client, {
      filters: [{ field: 'traits', operator: 'in', value: ['Mandalorian', 'Rebel'] }],
    })
    assert.deepEqual(ids, [both.card.id])
  })

  test('aspects: has these, exactly these, and none at all', async ({ client, assert }) => {
    const mono = await printing({ aspects: ['Vigilance'] })
    const dual = await printing({ aspects: ['Vigilance', 'Heroism'] })
    const neutral = await printing({ aspects: [] })

    const has = await found(client, {
      filters: [{ field: 'aspects', operator: 'in', value: ['Vigilance'] }],
    })
    assert.deepEqual(has, [mono.card.id, dual.card.id])

    const exact = await found(client, {
      filters: [{ field: 'aspectsExact', operator: 'in', value: ['Vigilance'] }],
    })
    assert.deepEqual(exact, [mono.card.id])

    const none = await found(client, {
      filters: [{ field: 'noAspect', operator: 'eq', value: true }],
    })
    assert.deepEqual(none, [neutral.card.id])
  })

  test('arenas read as either, cost as a range, uniqueness as a flag', async ({
    client,
    assert,
  }) => {
    const ground = await printing({ arenas: ['Ground'], cost: 2, isUnique: true })
    const space = await printing({ arenas: ['Space'], cost: 5 })

    const arenas = await found(client, {
      filters: [{ field: 'arenas', operator: 'in', value: ['Ground', 'Space'] }],
    })
    assert.deepEqual(arenas, [ground.card.id, space.card.id])

    const cheap = await found(client, {
      filters: [{ field: 'cost', operator: 'between', value: [0, 3] }],
    })
    assert.deepEqual(cheap, [ground.card.id])

    const unique = await found(client, {
      filters: [{ field: 'unique', operator: 'eq', value: true }],
    })
    assert.deepEqual(unique, [ground.card.id])
  })
})

test.group('Catalog by collection', () => {
  test('owned and missing answer for the reader, and only for them', async ({ client, assert }) => {
    const reader = await User.create({
      fullName: 'Catalog Reader',
      email: `catalog-${Date.now()}-${seq++}@example.com`,
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })
    const mine = await printing()
    const theirs = await printing()
    await CollectionItem.create({
      userId: reader.id,
      cardVariantId: mine.variant.id,
      locale: 'en',
      quantity: 2,
      note: null,
    })

    assert.deepEqual(await found(client, { collection: 'owned' }, { user: reader }), [mine.card.id])
    assert.deepEqual(await found(client, { collection: 'missing' }, { user: reader }), [
      theirs.card.id,
    ])
    // Nobody signed in: there is no collection to narrow by, so nothing is narrowed.
    assert.lengthOf(await found(client, { collection: 'owned' }), 2)
  })

  test('for play, a card short of three copies is still missing', async ({ client, assert }) => {
    const reader = await User.create({
      fullName: 'Playset Reader',
      email: `playset-${Date.now()}-${seq++}@example.com`,
      password: 'password123',
      emailVerifiedAt: DateTime.now(),
    })
    const single = await printing()
    const full = await printing()
    const leader = await printing({ type: 'Leader' })
    for (const [variant, quantity] of [
      [single.variant, 1],
      [full.variant, 3],
      [leader.variant, 1],
    ] as const) {
      await CollectionItem.create({
        userId: reader.id,
        cardVariantId: variant.id,
        locale: null,
        quantity,
        note: null,
      })
    }

    // One copy is a collected card and an unfinished playset; a leader needs one.
    assert.deepEqual(await found(client, { collection: 'missing' }, { user: reader }), [])
    assert.deepEqual(await found(client, { collection: 'playset' }, { user: reader }), [
      single.card.id,
    ])
  })
})

test.group('Catalog facets', () => {
  test('a trait is labelled in the reader language', async ({ client, assert }) => {
    const trait = `Zyxtrait${Date.now()}`
    for (let i = 0; i < 2; i++) {
      const { card } = await printing({ traits: [trait] })
      await CardTranslation.create({
        cardId: card.id,
        locale: 'it',
        traits: [`${trait}-it`],
        arenas: [],
      })
    }

    const response = await client.get('/api/v1/cards/facets').header('x-locale', 'it')
    response.assertStatus(200)
    const entry = (
      response.body().data.traits as { value: string; label: string; count: number }[]
    ).find((row) => row.value === trait)

    assert.deepEqual(entry, { value: trait, label: `${trait}-it`, count: 2 })
  })
})
