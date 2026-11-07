import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import User from '#models/user'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import CollectionItem from '#models/collection_item'
import { cardKey } from '#constants/cards'

let seq = 0

const dataOf = <T>(body: unknown): T => (body as { data: T }).data

type Summary = { id: number; units: number; complete: number; missing: number }
type Unit = {
  card: { id: number } | null
  printing: { id: number } | null
  version: string | null
  target: number
  owned: number
  missing: number
  yours: number | null
}

async function person(label: string) {
  return User.create({
    fullName: label,
    email: `${label}-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })
}

/**
 * A card of a made-up set, with its plain printing. `promoOf` files it the way
 * a weekly-play promo is: a set of its own, under the expansion it reprints.
 */
async function card(
  set: string,
  name: string,
  { type = 'Unit', promoOf }: { type?: string; promoOf?: string } = {}
) {
  seq += 1
  const row = await Card.create({
    cardUid: `goals-${Date.now()}-${seq}`,
    set,
    number: String(seq),
    name,
    subtitle: type === 'Leader' ? 'Of Goals' : null,
    key: cardKey(name, type === 'Leader' ? 'Of Goals' : null),
    nameKey: cardKey(name),
    type,
    aspects: ['Command'],
    arenas: [],
    traits: [],
    rarity: 'Common',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: !promoOf,
    parentSet: promoOf ?? null,
    variantType: 'Standard',
  })
  const plain = await printing(row, 'Standard')
  return { card: row, plain }
}

async function printing(row: Card, variantType: string) {
  seq += 1
  return CardVariant.create({
    cardId: row.id,
    cardUid: `${row.cardUid}-${seq}`,
    set: row.set,
    setName: 'Goals Set',
    number: String(seq),
    variantType,
    frontArt: `https://example.org/${seq}.png`,
    backArt: null,
    rarity: 'Common',
  })
}

async function own(user: User, variant: CardVariant, quantity: number) {
  return CollectionItem.create({
    userId: user.id,
    cardVariantId: variant.id,
    locale: null,
    quantity,
    note: null,
  })
}

async function goal(
  client: ApiClient,
  user: User,
  body: { set: string | null; copies: number; counting: string }
) {
  const response = await client.post('/api/v1/wishlist/goals').json(body).loginAs(user)
  response.assertStatus(200)
  return dataOf<Summary>(response.body())
}

async function missing(client: ApiClient, user: User, id: number, search?: string) {
  const response = await client
    .get(`/api/v1/wishlist/goals/${id}/missing`)
    .qs(search ? { search } : {})
    .loginAs(user)
  response.assertStatus(200)
  return (response.body() as { data: Unit[] }).data
}

/** An expansion of three cards, one of them reprinted as a promo. */
async function expansion(set: string) {
  const reprinted = await card(set, `Reprinted ${set} ${Date.now()}`)
  const promo = await card(`${set}P`, reprinted.card.name, { promoOf: set })
  const unowned = await card(set, `Unowned ${set} ${Date.now()}`)
  const leader = await card(set, `Leader ${set} ${Date.now()}`, { type: 'Leader' })
  return { reprinted, promo, unowned, leader }
}

test.group('Wishlist goals', () => {
  test('three of every card, any printing: a promo counts, a leader is wanted once', async ({
    client,
    assert,
  }) => {
    const reader = await person('goal-player')
    const { reprinted, promo, unowned, leader } = await expansion('QGA')
    await own(reader, reprinted.plain, 2)
    await own(reader, promo.plain, 1)

    const summary = await goal(client, reader, { set: 'QGA', copies: 3, counting: 'card' })
    assert.deepInclude(summary, { units: 3, complete: 1, missing: 4 })

    const rows = await missing(client, reader, summary.id)
    assert.sameDeepMembers(
      rows.map((row) => [row.card?.id, row.target, row.missing]),
      [
        [unowned.card.id, 3, 3],
        [leader.card.id, 1, 1],
      ]
    )
  })

  test('three from the set itself: the promo does not count', async ({ client, assert }) => {
    const reader = await person('goal-set')
    const { reprinted, promo } = await expansion('QGB')
    await own(reader, reprinted.plain, 2)
    await own(reader, promo.plain, 1)

    const summary = await goal(client, reader, { set: 'QGB', copies: 3, counting: 'set' })
    assert.deepInclude(summary, { units: 3, complete: 0, missing: 5 })

    const rows = await missing(client, reader, summary.id)
    const short = rows.find((row) => row.card?.id === reprinted.card.id)
    assert.deepInclude(short, { owned: 2, missing: 1 })
  })

  test('one of every version: a hyperspace counts for the normal one, a showcase is apart', async ({
    client,
    assert,
  }) => {
    const reader = await person('goal-versions')
    const { card: row } = await card('QGC', `Versions ${Date.now()}`)
    const hyperspace = await printing(row, 'Hyperspace')
    const showcase = await printing(row, 'Showcase')
    await own(reader, hyperspace, 1)

    const summary = await goal(client, reader, { set: 'QGC', copies: 1, counting: 'version' })
    assert.deepInclude(summary, { units: 2, complete: 1, missing: 1 })

    const rows = await missing(client, reader, summary.id)
    assert.deepEqual(
      rows.map((unit) => [unit.version, unit.printing?.id]),
      [['Showcase', showcase.id]]
    )
  })

  test('one of every printing: each finish on its own', async ({ client, assert }) => {
    const reader = await person('goal-printings')
    const { card: row, plain } = await card('QGD', `Printings ${Date.now()}`)
    const hyperspace = await printing(row, 'Hyperspace')
    const showcase = await printing(row, 'Showcase')
    await own(reader, hyperspace, 1)

    const summary = await goal(client, reader, { set: 'QGD', copies: 1, counting: 'printing' })
    assert.deepInclude(summary, { units: 3, complete: 1, missing: 2 })

    const rows = await missing(client, reader, summary.id)
    assert.sameMembers(
      rows.map((unit) => unit.printing?.id),
      [plain.id, showcase.id]
    )
  })

  test('every expansion at once, and asking again only changes the copies', async ({
    client,
    assert,
  }) => {
    const reader = await person('goal-everything')
    const { unowned } = await expansion('QGE')

    const first = await goal(client, reader, { set: null, copies: 1, counting: 'card' })
    const again = await goal(client, reader, { set: null, copies: 3, counting: 'card' })
    assert.equal(again.id, first.id)

    const rows = await missing(client, reader, again.id, unowned.card.name)
    assert.deepEqual(
      rows.map((row) => [row.card?.id, row.missing]),
      [[unowned.card.id, 3]]
    )

    const goals = await client.get('/api/v1/wishlist/goals').loginAs(reader)
    assert.lengthOf(dataOf<Summary[]>(goals.body()), 1)
  })

  test("somebody else's goal is not there to read", async ({ client }) => {
    const owner = await person('goal-owner')
    const other = await person('goal-other')
    await expansion('QGF')
    const summary = await goal(client, owner, { set: 'QGF', copies: 3, counting: 'card' })

    const response = await client.get(`/api/v1/wishlist/goals/${summary.id}/missing`).loginAs(other)
    response.assertStatus(404)
  })

  test('a set nobody prints is refused', async ({ client }) => {
    const reader = await person('goal-unknown')
    const response = await client
      .post('/api/v1/wishlist/goals')
      .json({ set: 'NOPE', copies: 3, counting: 'card' })
      .loginAs(reader)
    response.assertStatus(422)
  })
})

test.group('A shared wishlist with goals', () => {
  test('shows each goal, and to a signed-in reader what they could give', async ({
    client,
    assert,
  }) => {
    const owner = await person('goal-sharer')
    const friend = await person('goal-friend')
    const { unowned } = await expansion('QGG')
    await own(friend, unowned.plain, 2)

    const summary = await goal(client, owner, { set: 'QGG', copies: 3, counting: 'card' })
    const shared = await client.post('/api/v1/wishlist/share').json({ shared: true }).loginAs(owner)
    const token = dataOf<{ token: string }>(shared.body()).token

    const open = await client.get(`/api/v1/wishlists/shared/${token}`)
    open.assertStatus(200)
    const list = dataOf<{ goals: Summary[]; missing: number }>(open.body())
    assert.deepEqual(
      list.goals.map((entry) => entry.id),
      [summary.id]
    )
    assert.equal(list.missing, summary.missing)

    const page = await client
      .get(`/api/v1/wishlists/shared/${token}/goals/${summary.id}`)
      .loginAs(friend)
    page.assertStatus(200)
    const rows = (page.body() as { data: Unit[] }).data
    assert.equal(rows.find((row) => row.card?.id === unowned.card.id)?.yours, 2)
  })
})
