import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import Card from '#models/card'
import CardTranslation from '#models/card_translation'
import CardManager from '#managers/card_manager'
import transactionService from '#services/transaction_service'
import { cardKey } from '#constants/cards'

let seq = 0

async function catalogCard(name: string, subtitle: string, mainSet = true) {
  return Card.create({
    cardUid: `res-${Date.now()}-${seq++}`,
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
    mainSet,
  })
}

async function translate(cardId: number, locale: string, name: string, subtitle: string) {
  return CardTranslation.create({
    cardId,
    locale,
    subtitle,
    key: cardKey(name, subtitle),
    type: null,
    traits: [],
    arenas: [],
    rarity: null,
    setName: null,
    frontArt: null,
    backArt: null,
  })
}

/** resolveByName reaches for the request's transaction; there is no request here. */
async function resolve(labels: string[]) {
  const trx = await db.transaction()
  try {
    return await transactionService.runWithTrx(trx, () => new CardManager().resolveByName(labels))
  } finally {
    await trx.rollback()
  }
}

test.group('Resolving a decklist written in another language', () => {
  test('a translated subtitle reaches the English card', async ({ assert }) => {
    const unique = `Faithful Friend ${Date.now()}${seq++}`
    const card = await catalogCard('Luke Skywalker', unique)
    const french = `Ami Fidèle ${Date.now()}${seq++}`
    await translate(card.id, 'fr', 'Luke Skywalker', french)

    const found = await resolve([`Luke Skywalker | ${french}`])

    assert.equal(found.get(cardKey('Luke Skywalker', french))?.id, card.id)
  })

  test('English still wins where both spellings exist', async ({ assert }) => {
    const english = `Sole Spelling ${Date.now()}${seq++}`
    const card = await catalogCard('Boba Fett', english)
    // A translation whose key collides with the English label of the same card.
    await translate(card.id, 'it', 'Boba Fett', english)

    const found = await resolve([`Boba Fett | ${english}`])

    assert.equal(found.get(cardKey('Boba Fett', english))?.id, card.id)
  })

  test('a spelling two cards share resolves to neither', async ({ assert }) => {
    const shared = `Shared Words ${Date.now()}${seq++}`
    const first = await catalogCard(`Ahsoka Tano ${seq++}`, `First ${seq}`)
    const second = await catalogCard(`Ahsoka Tano ${seq++}`, `Second ${seq}`)
    // Both translate to the same label - which is exactly when guessing is worse
    // than answering nothing.
    await translate(first.id, 'de', 'Same Name', shared)
    await translate(second.id, 'es', 'Same Name', shared)

    const found = await resolve([`Same Name | ${shared}`])

    assert.isUndefined(found.get(cardKey('Same Name', shared)))
  })

  test('a promo printing does not answer for a translated name', async ({ assert }) => {
    const subtitle = `Promo Only ${Date.now()}${seq++}`
    const promo = await catalogCard(`Din Djarin ${seq++}`, subtitle, false)
    const italian = `Solo Promo ${Date.now()}${seq++}`
    await translate(promo.id, 'it', 'Din Djarin', italian)

    const found = await resolve([`Din Djarin | ${italian}`])

    assert.isUndefined(found.get(cardKey('Din Djarin', italian)))
  })

  test('a card reprinted in two sets is one card, not an ambiguity', async ({ assert }) => {
    // The French for Open Fire reached the SOR printing and the TWI one, and
    // counting rows called that ambiguous - while the English `Open Fire`
    // resolved, because that pass compares name and subtitle.
    const name = `Open Fire ${Date.now()}${seq++}`
    const first = await catalogCard(name, '')
    const second = await catalogCard(name, '')
    const french = `Ouvrir le Feu ${Date.now()}${seq++}`
    await translate(first.id, 'fr', french, '')
    await translate(second.id, 'fr', french, '')

    const found = await resolve([french])
    const answer = found.get(cardKey(french))

    assert.isDefined(answer)
    assert.include([first.id, second.id], answer!.id)
  })
})
