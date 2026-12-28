import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Card from '#models/card'
import CardTranslation from '#models/card_translation'
import CardVariant from '#models/card_variant'
import { cardKey } from '#constants/cards'

let seq = 0

async function reader() {
  return User.create({
    fullName: 'Rex Base',
    email: `locale-${Date.now()}-${seq++}@example.com`,
    password: 'password123',
    emailVerifiedAt: DateTime.now(),
  })
}

/** An expansion card, because the art index only carries those. */
async function card(name: string, subtitle: string) {
  const uid = `uid-${Date.now()}-${seq++}`
  return Card.create({
    cardUid: uid,
    set: 'ZZZ',
    number: String(seq),
    name,
    subtitle,
    key: cardKey(name, subtitle),
    nameKey: cardKey(name),
    type: 'Unit',
    aspects: ['Vigilance'],
    arenas: ['Ground'],
    traits: ['Force'],
    rarity: 'Common',
    frontArt: 'https://example.org/en-front.png',
    backArt: null,
    mainSet: true,
    setName: 'Zed Set',
    variantType: 'Standard',
  })
}

test.group('Card language', () => {
  test('the art index answers with the picture printed in that language', async ({
    client,
    assert,
  }) => {
    const printing = await card('Luke Skywalker', `Faithful Friend ${seq}`)
    await CardTranslation.create({
      cardId: printing.id,
      locale: 'it',
      subtitle: 'Amico Fidato',
      type: 'Unità',
      traits: ['Forza'],
      arenas: ['Terrestre'],
      rarity: 'Comune',
      setName: 'Set Zeta',
      frontArt: 'https://example.org/it-front.png',
      backArt: null,
    })

    const user = await reader()
    const english = await client.get('/api/v1/cards/art').loginAs(user)
    const italian = await client.get('/api/v1/cards/art').header('x-locale', 'it').loginAs(user)

    const artFor = (body: { data: { k: string; f: string; t: string }[] }) =>
      body.data.find((entry) => entry.k === printing.key)?.f

    assert.equal(artFor(english.body()), 'https://example.org/en-front.png')
    assert.equal(artFor(italian.body()), 'https://example.org/it-front.png')
  })

  test('a leader carries its colours, two where it prints two and none where it has none', async ({
    client,
    assert,
  }) => {
    const leaders = {
      one: ['Heroism', 'Cunning'],
      two: ['Vigilance', 'Aggression'],
      none: ['Villainy'],
    }
    const keys: Record<string, string> = {}
    for (const [name, aspects] of Object.entries(leaders)) {
      const leader = await card(`Leader ${name}`, `Coloured ${seq}`)
      await leader.merge({ type: 'Leader', aspects }).save()
      keys[name] = leader.key
    }
    const unit = await card('Jawa', `Colourless ${seq}`)

    const response = await client.get('/api/v1/cards/art')
    const coloursOf = (key: string) =>
      response.body().data.find((entry: { k: string }) => entry.k === key)?.c

    assert.deepEqual(coloursOf(keys.one), ['Cunning'])
    assert.deepEqual(coloursOf(keys.two), ['Vigilance', 'Aggression'])
    assert.deepEqual(coloursOf(keys.none), [])
    assert.isUndefined(coloursOf(unit.key))
  })

  test('the type stays English, because the client looks cards up by it', async ({
    client,
    assert,
  }) => {
    const printing = await card('Ahsoka Tano', `Snips ${seq}`)
    await CardTranslation.create({
      cardId: printing.id,
      locale: 'it',
      subtitle: 'Piccoletta',
      type: 'Unità',
      traits: [],
      arenas: [],
      rarity: null,
      setName: null,
      frontArt: null,
      backArt: null,
    })

    const user = await reader()
    const response = await client.get('/api/v1/cards/art').header('x-locale', 'it').loginAs(user)
    const entry = response.body().data.find((row: { k: string }) => row.k === printing.key) as {
      t: string
    }

    assert.equal(entry.t, 'Unit')
  })

  test('a card the language has not been given stays in English', async ({ client, assert }) => {
    const printing = await card('Boba Fett', `Untranslated ${seq}`)

    const user = await reader()
    const response = await client.get('/api/v1/cards/art').header('x-locale', 'it').loginAs(user)
    const entry = response.body().data.find((row: { k: string }) => row.k === printing.key) as {
      f: string
    }

    assert.equal(entry.f, 'https://example.org/en-front.png')
  })

  test('an unknown language is answered in English rather than refused', async ({
    client,
    assert,
  }) => {
    const printing = await card('Din Djarin', `Unknown Tongue ${seq}`)

    const user = await reader()
    const response = await client
      .get('/api/v1/cards/art')
      .header('x-locale', 'klingon')
      .loginAs(user)

    response.assertStatus(200)
    const entry = response.body().data.find((row: { k: string }) => row.k === printing.key) as {
      f: string
    }
    assert.equal(entry.f, 'https://example.org/en-front.png')
  })
})

test.group('A special printing keeps its own picture', () => {
  test('a Prestige row is not given the plain art by the translation', async ({
    client,
    assert,
  }) => {
    const subtitle = `Prestige Subject ${Date.now()}${seq++}`
    const printing = await card('Sabine Wren', subtitle)

    // The card row is the plain printing, and there is a second, fancier one.
    await CardVariant.create({
      cardId: printing.id,
      cardUid: printing.cardUid!,
      set: 'ZZZ',
      setName: 'Zed Set',
      number: printing.number,
      variantType: 'Standard',
      frontArt: 'https://example.org/en-front.png',
      backArt: null,
      rarity: 'Common',
    })
    await CardVariant.create({
      cardId: printing.id,
      cardUid: `${printing.cardUid}-prestige`,
      set: 'ZZZ',
      setName: 'Zed Set',
      number: `${printing.number}p`,
      variantType: 'Standard Prestige',
      frontArt: 'https://example.org/prestige.png',
      backArt: null,
      rarity: 'Special',
    })

    await CardTranslation.create({
      cardId: printing.id,
      locale: 'it',
      subtitle: 'Sottotitolo tradotto',
      type: null,
      traits: [],
      arenas: [],
      rarity: 'Comune',
      setName: 'Set Zeta',
      // The Italian *plain* art: right for the plain row, wrong for every other.
      frontArt: 'https://example.org/it-front.png',
      backArt: null,
    })

    const user = await reader()
    const response = await client
      .get('/api/v1/cards')
      .qs({ perPage: 100, set: 'ZZZ' })
      .header('x-locale', 'it')
      .loginAs(user)

    response.assertStatus(200)
    const rows = (
      response.body() as unknown as {
        data: { name: string; variantType: string; frontArt: string; rarity: string }[]
      }
    ).data.filter((row) => row.name === 'Sabine Wren')

    const prestige = rows.find((row) => row.variantType === 'Standard Prestige')
    assert.isDefined(prestige)
    assert.equal(prestige!.frontArt, 'https://example.org/prestige.png')
    // The rarity is the printing's too, not the card's translated one.
    assert.equal(prestige!.rarity, 'Special')
  })
})
