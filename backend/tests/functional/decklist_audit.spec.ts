import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Card from '#models/card'
import DeckCard from '#models/deck_card'
import Entry from '#models/entry'
import Player from '#models/player'
import Tournament from '#models/tournament'
import CardManager from '#managers/card_manager'
import DecklistAuditManager from '#managers/decklist_audit_manager'
import transactionService from '#services/transaction_service'
import type { DecklistData } from '#constants/matches'

const COUNTRY = 'Auditland'

let seq = 0

async function entry(deckState = 'absent', url: string | null = null) {
  const tournament = await Tournament.create({
    type: 'Planetary Qualifier',
    players: 8,
    set: 'ASH',
    date: DateTime.fromISO('2019-01-05'),
    location: `Audit ${seq++}`,
    structure: '4 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/${980000 + seq}`,
    country: COUNTRY,
    format: 'Premier',
  })
  const player = await Player.create({ name: `Audit ${seq++}` })

  return Entry.create({
    tournamentId: tournament.id,
    playerId: player.id,
    leaderName: 'Unknown',
    baseName: 'Unknown',
    deckState: deckState as never,
    decklistUrl: url,
  })
}

const list = (over: Partial<DecklistData> = {}): DecklistData => ({
  leader: 'Unknown',
  base: 'Unknown',
  leaderSlug: null,
  baseSlug: null,
  mainDeck: [],
  sideboard: [],
  state: 'complete',
  declared: null,
  ...over,
})

/** A manager called from a test has no request around it; see upcoming.spec. */
async function inTrx<T>(work: () => Promise<T>): Promise<T> {
  const trx = await db.transaction()
  try {
    const result = await transactionService.runWithTrx(trx, work)
    await trx.commit()
    return result
  } catch (error) {
    await trx.rollback()
    throw error
  }
}

const censusFor = () =>
  inTrx(() => new DecklistAuditManager().census({ from: '2019-01-05', to: '2019-01-05' }))

test.group('The decklist census', () => {
  test('counts each state apart, per set', async ({ assert }) => {
    await entry('complete', 'https://melee.gg/Decklist/View/one')
    await entry('partial', 'https://melee.gg/Decklist/View/two')
    await entry('invalid', 'https://melee.gg/Decklist/View/three')
    await entry('absent', 'https://melee.gg/Decklist/View/four')
    await entry('absent', null)

    const rows = await censusFor()
    const ash = rows.find((row) => row.set === 'ASH')

    assert.isDefined(ash)
    assert.equal(ash!.complete, 1)
    assert.equal(ash!.partial, 1)
    assert.equal(ash!.invalid, 1)
    // Published a link we read nothing from, and published none at all: two
    // different failures, counted apart.
    assert.equal(ash!.unread, 1)
    assert.equal(ash!.unpublished, 1)
  })

  test('offers for rereading only the entries that published a link', async ({ assert }) => {
    const withUrl = await entry('absent', 'https://melee.gg/Decklist/View/five')
    const without = await entry('absent', null)

    const targets = await inTrx(() =>
      new DecklistAuditManager().rereadable({ from: '2019-01-05', to: '2019-01-05' })
    )
    const ids = targets.map((one) => one.id)

    assert.include(ids, withUrl.id)
    assert.notInclude(ids, without.id)
  })
})

test.group('Rewriting an entry from a list read again', () => {
  test('the cards, the archetype and the state are written together', async ({ assert }) => {
    const row = await entry('absent', 'https://melee.gg/Decklist/View/six')

    await inTrx(() =>
      new DecklistAuditManager().apply(
        row.id,
        list({
          leader: 'Dedra Meero | Not Wasting Time',
          base: 'Colossus',
          mainDeck: [{ name: 'Vanquish', quantity: 3 }],
          sideboard: [{ name: 'Waylay', quantity: 2 }],
        })
      )
    )

    await row.refresh()
    const cards = await DeckCard.query().where('entryId', row.id)

    assert.equal(row.deckState, 'complete')
    assert.equal(row.leaderName, 'Dedra Meero | Not Wasting Time')
    assert.lengthOf(cards, 2)
  })

  /**
   * The mark is about the tournament's rules, not about the names being false,
   * so the archetype survives and only the cards go.
   */
  test('a list melee rejects keeps its archetype and loses its cards', async ({ assert }) => {
    const row = await entry('complete', 'https://melee.gg/Decklist/View/seven')
    await DeckCard.create({ entryId: row.id, name: 'Vanquish', quantity: 3, zone: 'main' })

    await inTrx(() =>
      new DecklistAuditManager().apply(
        row.id,
        list({ leader: 'Cad Bane | Still Faster than You', state: 'invalid' })
      )
    )

    await row.refresh()

    assert.equal(row.deckState, 'invalid')
    assert.equal(row.leaderName, 'Cad Bane | Still Faster than You')
    assert.lengthOf(await DeckCard.query().where('entryId', row.id), 0)
  })

  /**
   * The reason the slug is read at all. Five different cards are called
   * Millennium Falcon and all are legal at once, so the name alone cannot pick
   * one - but melee already had, when it linked the card on the page.
   */
  test('an ambiguous name is resolved by the printing melee linked', async ({ assert }) => {
    const wanted = await Card.query()
      .where('mainSet', true)
      .where('name', 'Millennium Falcon')
      .where('subtitle', "Lando's Pride")
      .first()

    if (!wanted) {
      assert.isTrue(true, 'catalog has no Millennium Falcon here')
      return
    }

    const row = await entry('absent', 'https://melee.gg/Decklist/View/eight')

    await inTrx(() =>
      new DecklistAuditManager().apply(
        row.id,
        list({
          mainDeck: [{ name: 'Millennium Falcon', quantity: 1, slug: wanted.meleeSlug }],
        })
      )
    )

    const [card] = await DeckCard.query().where('entryId', row.id)

    assert.equal(card.cardId, wanted.id)

    // ...and without the slug it stays unresolved, rather than picking one of
    // the five at random.
    const other = await entry('absent', 'https://melee.gg/Decklist/View/nine')
    await inTrx(() =>
      new DecklistAuditManager().apply(
        other.id,
        list({ mainDeck: [{ name: 'Millennium Falcon', quantity: 1 }] })
      )
    )

    const [guessed] = await DeckCard.query().where('entryId', other.id)
    assert.isNull(guessed.cardId)
  })

  /**
   * The row this rule was written for: melee rejected the list, and what it
   * named as leader is a unit.
   */
  test('a rejected list that names a unit as its leader names no archetype', async ({ assert }) => {
    const unit = await Card.query().where('mainSet', true).where('type', 'Unit').firstOrFail()
    const row = await entry('absent', 'https://melee.gg/Decklist/View/eleven')
    row.baseName = '47, Exclamation:'
    await row.save()

    await inTrx(() =>
      new DecklistAuditManager().apply(
        row.id,
        list({
          leader: `${unit.name} | ${unit.subtitle ?? ''}`,
          leaderSlug: unit.meleeSlug,
          state: 'invalid',
        })
      )
    )

    await row.refresh()

    assert.equal(row.leaderName, 'Unknown')
    // ...and the base goes with it: an archetype is the pair, and the meta
    // queries only drop an entry when both halves are unknown.
    assert.equal(row.baseName, 'Unknown')
  })

  test('a title too long to be a card name is dropped on rereading', async ({ assert }) => {
    const row = await entry('absent', 'https://melee.gg/Decklist/View/twelve')
    // Past LEADER_LIMIT, and inside what the column holds.
    row.leaderName = `0-0-0, Translation and Torture ${'& Blockade Runner '.repeat(6)}`
    await row.save()

    await inTrx(() => new DecklistAuditManager().apply(row.id, list({ state: 'invalid' })))

    await row.refresh()

    assert.equal(row.leaderName, 'Unknown')
  })

  test('a list that names no leader leaves the one the standings gave', async ({ assert }) => {
    const row = await entry('absent', 'https://melee.gg/Decklist/View/ten')
    row.leaderName = 'Jyn Erso, Resisting'
    await row.save()

    await inTrx(() =>
      new DecklistAuditManager().apply(
        row.id,
        list({ mainDeck: [{ name: 'Vanquish', quantity: 3 }] })
      )
    )

    await row.refresh()

    assert.equal(row.leaderName, 'Jyn Erso, Resisting')
  })

  test('the standings win over a list that names a different leader', async ({ assert }) => {
    const row = await entry('absent', 'https://melee.gg/Decklist/View/eleven')
    row.leaderName = 'Jyn Erso, Resisting'
    await row.save()

    await inTrx(() =>
      new DecklistAuditManager().apply(
        row.id,
        list({ leader: 'Darth Vader, Dark Lord of the Sith' })
      )
    )

    await row.refresh()

    // Both name the deck, and melee builds the standings column from what the
    // player registered while the list carries a title they typed themselves.
    assert.equal(row.leaderName, 'Jyn Erso, Resisting')
  })

  test('an answer given by hand for one list survives the next reread', async ({ assert }) => {
    const row = await entry('absent', 'https://melee.gg/Decklist/View/twelve')
    const card = await Card.query().where('mainSet', true).firstOrFail()

    await inTrx(() =>
      new DecklistAuditManager().apply(row.id, list({ mainDeck: [{ name: 'Coupe', quantity: 1 }] }))
    )

    const before = await DeckCard.query().where('entryId', row.id).firstOrFail()
    assert.isNull(before.cardId)

    await inTrx(() => new CardManager().assignSlot(row.id, 'Coupe', card.id))

    await inTrx(() =>
      new DecklistAuditManager().apply(row.id, list({ mainDeck: [{ name: 'Coupe', quantity: 1 }] }))
    )

    const after = await DeckCard.query().where('entryId', row.id).firstOrFail()

    assert.equal(after.cardId, card.id)
    assert.isTrue(after.manual)
  })
})
