import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import Card from '#models/card'
import Player from '#models/player'
import Entry from '#models/entry'
import Tournament from '#models/tournament'
import DeckCard from '#models/deck_card'
import CardManager from '#managers/card_manager'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'
import { DateTime } from 'luxon'

let seq = 0

async function catalogCard(name: string, subtitle: string) {
  return Card.create({
    cardUid: `relink-${Date.now()}-${seq++}`,
    set: 'ZZZ',
    number: String(seq),
    name,
    subtitle,
    key: cardKey(name, subtitle),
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

async function entryWithUnresolved(label: string) {
  const tournament = await Tournament.create({
    type: 'Relink Test',
    players: 8,
    set: 'ZZZ',
    date: DateTime.fromISO('2026-06-01'),
    location: 'Test',
    structure: '3 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/relink-${Date.now()}-${seq++}`,
    country: 'Italy',
    format: 'Premier',
  })
  const player = await Player.create({ name: `relink-${Date.now()}-${seq++}` })
  const entry = await Entry.create({
    tournamentId: tournament.id,
    playerId: player.id,
    leaderName: label,
    baseName: 'Unknown',
    rank: 1,
  })
  await DeckCard.create({ entryId: entry.id, name: label, quantity: 1, zone: 'main' })

  return entry
}

test.group('Relinking names to the catalog', () => {
  test('a decklist name spelled as the catalog spells it gets attached', async ({ assert }) => {
    const subtitle = `Relink Subject ${Date.now()}${seq++}`
    const card = await catalogCard('Luke Skywalker', subtitle)
    // The raw label as a source writes it, which is not its normalised key.
    const entry = await entryWithUnresolved(`Luke Skywalker | ${subtitle}`)

    const trx = await db.transaction()
    try {
      await transactionService.runWithTrx(trx, () => new CardManager().relinkByName())
      await trx.commit()
    } catch (error) {
      await trx.rollback()
      throw error
    }

    await entry.refresh()
    await entry.load('cards')

    assert.equal(entry.leaderCardId, card.id)
    assert.equal(entry.cards[0].cardId, card.id)
  })
})
