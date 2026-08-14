import { test } from '@japa/runner'
import User from '#models/user'
import Card from '#models/card'
import Player from '#models/player'
import Tournament from '#models/tournament'
import Entry from '#models/entry'
import DeckCard from '#models/deck_card'
import { DateTime } from 'luxon'
import { createUserWithPermission } from '#tests/functional/helpers'
import { PERMISSION_SLUGS } from '#constants/permissions'

type UnresolvedBody = {
  data: {
    name: string
    slot: string
    entries: number
    tournaments: number
    decks: { entryId: number; player: string | null; tournament: string }[]
  }[]
}

/** A tournament with one deck whose names reach nothing in the catalog. */
async function seedUnresolvedDeck(label: string) {
  const tournament = await Tournament.create({
    type: 'Store Showdown',
    players: 8,
    set: 'ASH',
    date: DateTime.fromISO('2026-08-01'),
    location: label,
    structure: 'Swiss',
    meleeLink: `https://melee.gg/${label}`,
    country: 'IT',
    format: 'Premier',
  })

  const player = await Player.create({ name: `${label} player` })

  const entry = await Entry.create({
    tournamentId: tournament.id,
    playerId: player.id,
    rank: 1,
    leaderName: `${label} leader`,
    baseName: `${label} base`,
  })

  await DeckCard.create({
    entryId: entry.id,
    name: `${label} card`,
    quantity: 3,
    zone: 'main',
  })

  return { tournament, player, entry }
}

test.group('Unresolved cards', () => {
  test('requires authentication', async ({ client }) => {
    const response = await client.get('/api/v1/cards/unresolved')

    response.assertStatus(401)
  })

  test('requires the cards.audit permission', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'no-audit@example.com',
      password: 'password123',
    })

    const response = await client.get('/api/v1/cards/unresolved').loginAs(user)

    response.assertStatus(403)
  })

  test('reports every name that reached no card, with the decks that played it', async ({
    client,
    assert,
  }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.CARDS_AUDIT)
    const { entry, player } = await seedUnresolvedDeck('audit-one')

    const response = await client.get('/api/v1/cards/unresolved').loginAs(user)

    response.assertStatus(200)
    const body = response.body() as unknown as UnresolvedBody

    for (const [slot, name] of [
      ['leader', 'audit-one leader'],
      ['base', 'audit-one base'],
      ['deck', 'audit-one card'],
    ]) {
      const row = body.data.find((entryRow) => entryRow.name === name)
      assert.exists(row, `${name} is missing from the report`)
      assert.equal(row!.slot, slot)
      assert.equal(row!.entries, 1)
      assert.equal(row!.tournaments, 1)
      assert.deepInclude(row!.decks[0], { entryId: entry.id, player: player.name })
    }
  })

  test('attaching a card answers every deck carrying that name', async ({ client, assert }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.CARDS_AUDIT)
    const first = await seedUnresolvedDeck('audit-alias')
    // A second event writing the same leader with a different case and a
    // trailing space: one answer has to cover both, or the name comes straight
    // back to this page.
    const second = await seedUnresolvedDeck('audit-alias-two')
    await Entry.query().where('id', second.entry.id).update({ leaderName: 'AUDIT-ALIAS LEADER ' })

    const card = await Card.create({
      cardUid: 'audit-alias-uid',
      set: 'ASH',
      number: '9002',
      name: 'Something Else Entirely',
      key: 'something-else-entirely',
      nameKey: 'something-else-entirely',
      type: 'Leader',
      frontArt: 'https://example.invalid/alias.png',
      mainSet: true,
      variantType: 'Standard',
    })

    const response = await client
      .post('/api/v1/cards/aliases')
      .json({ name: 'audit-alias leader', cardId: card.id })
      .loginAs(user)

    response.assertStatus(200)
    const body = response.body() as unknown as { data: { leaders: number } }
    assert.equal(body.data.leaders, 2)

    for (const entry of [first.entry, second.entry]) {
      const reloaded = await Entry.findOrFail(entry.id)
      assert.equal(reloaded.leaderCardId, card.id)
    }

    const listing = await client.get('/api/v1/cards/unresolved').loginAs(user)
    const names = (listing.body() as unknown as UnresolvedBody).data.map((row) => row.name)
    assert.notInclude(names, 'audit-alias leader')
  })

  test('attaching requires the cards.audit permission', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: 'no-alias@example.com',
      password: 'password123',
    })

    const response = await client
      .post('/api/v1/cards/aliases')
      .json({ name: 'anything', cardId: 1 })
      .loginAs(user)

    response.assertStatus(403)
  })

  test('leaves out the names that did resolve', async ({ client, assert }) => {
    const user = await createUserWithPermission(PERMISSION_SLUGS.CARDS_AUDIT)
    const { entry } = await seedUnresolvedDeck('audit-two')

    // Created rather than taken from the catalog, so the test says the same
    // thing on a database that has not imported one yet.
    const card = await Card.create({
      cardUid: 'audit-two-uid',
      set: 'ASH',
      number: '9001',
      name: 'audit-two leader',
      key: 'audit-two-leader',
      nameKey: 'audit-two-leader',
      type: 'Leader',
      frontArt: 'https://example.invalid/audit.png',
      mainSet: true,
      variantType: 'Standard',
    })
    await Entry.query().where('id', entry.id).update({ leaderCardId: card.id })

    const response = await client.get('/api/v1/cards/unresolved').loginAs(user)

    const body = response.body() as unknown as UnresolvedBody
    assert.notExists(body.data.find((row) => row.name === 'audit-two leader'))
    assert.exists(body.data.find((row) => row.name === 'audit-two base'))
  })
})
