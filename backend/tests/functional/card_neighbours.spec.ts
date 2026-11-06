import { test } from '@japa/runner'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import { cardKey } from '#constants/cards'
import { encodeListQuery } from '#constants/list_query'

/** A set code no real expansion uses, so the walk reads only these cards. */
const SET = 'QQX'

let seq = 0

async function card(number: number, variants: string[] = ['Standard'], type = 'Unit') {
  seq += 1
  const name = `Walk Card ${number}${type === 'Token Unit' ? ' Token' : ''}`
  const row = await Card.create({
    cardUid: `walk-${Date.now()}-${seq}`,
    set: SET,
    number: String(number),
    name,
    subtitle: null,
    key: cardKey(name),
    nameKey: cardKey(name),
    type,
    aspects: [],
    arenas: [],
    traits: [],
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    variantType: 'Standard',
  })

  for (const [index, variantType] of variants.entries()) {
    await CardVariant.create({
      cardId: row.id,
      cardUid: `${row.cardUid}-${index}`,
      set: SET,
      setName: 'Walk Set',
      number: String(number + index * 300),
      variantType,
      frontArt: 'https://example.org/front.png',
      backArt: null,
      rarity: 'Common',
    })
  }

  return row
}

type Walk = {
  previous: { id: number } | null
  next: { id: number } | null
  position: number
  total: number
}

async function walk(client: any, id: number, version?: string): Promise<Walk> {
  const response = await client.get(`/api/v1/cards/${id}/neighbours`).qs(version ? { version } : {})
  response.assertStatus(200)
  return response.body().data
}

test.group('Walking a set from the card page', () => {
  test('previous and next in collector order, tokens last', async ({ client, assert }) => {
    const token = await card(1, ['Standard'], 'Token Unit')
    const first = await card(1)
    const second = await card(2)
    const tenth = await card(10)

    const middle = await walk(client, second.id)
    assert.equal(middle.previous?.id, first.id)
    // Ten after two: the number is a string, and "10" would otherwise sort first.
    assert.equal(middle.next?.id, tenth.id)
    assert.deepInclude(middle, { position: 2, total: 4 })

    const start = await walk(client, first.id)
    const end = await walk(client, tenth.id)
    const after = await walk(client, token.id)
    assert.isNull(start.previous)
    assert.equal(end.next?.id, token.id)
    assert.isNull(after.next)
  })

  test('walking a version skips the cards that do not have it', async ({ client, assert }) => {
    const one = await card(1, ['Standard', 'Standard Prestige'])
    await card(2)
    const three = await card(3, ['Standard', 'Foil Prestige'])

    const prestige = await walk(client, one.id, 'Prestige')
    assert.equal(prestige.next?.id, three.id)
    assert.deepInclude(prestige, { position: 1, total: 2 })
  })

  test('a card that does not exist is a 404', async ({ client }) => {
    const response = await client.get('/api/v1/cards/999999999/neighbours')
    response.assertStatus(404)
  })
})

test.group('Every finish of a catalog tile', () => {
  test('a tile carries its own printings, the plain one first', async ({ client, assert }) => {
    const row = await card(1, ['Hyperspace Foil', 'Standard', 'Standard Foil', 'Standard Prestige'])

    const response = await client.get('/api/v1/cards').qs({
      perPage: 10,
      q: encodeListQuery({ filters: [{ field: 'set', operator: 'eq', value: SET }], sort: [] }),
    })
    response.assertStatus(200)
    const tiles = response.body().data as {
      id: number
      variantType: string
      finishes: { variantType: string }[]
    }[]

    const standard = tiles.find((tile) => tile.id === row.id && tile.variantType === 'Standard')
    assert.deepEqual(
      standard?.finishes.map((finish) => finish.variantType),
      ['Standard', 'Standard Foil', 'Hyperspace Foil']
    )
    // The prestige is a tile of its own, so it is not offered under the plain one.
    const prestige = tiles.find((tile) => tile.id === row.id && tile.variantType !== 'Standard')
    assert.deepEqual(
      prestige?.finishes.map((finish) => finish.variantType),
      ['Standard Prestige']
    )
  })
})
