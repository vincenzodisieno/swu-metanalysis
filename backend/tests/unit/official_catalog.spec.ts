import { test } from '@japa/runner'
import { plainText, printingOf, type PrintingDocument } from '#services/official_catalog'

const document = (changes: Partial<PrintingDocument> = {}): PrintingDocument => ({
  id: '6abb9a86ec4dc2579c2843ad',
  legacyUid: 319685377,
  cardNumber: 3,
  printingType: { slug: 'standard' },
  variantType: { name: 'Standard' },
  rarity: { name: 'Rare' },
  set: { code: 'TS26', name: '2026 Twin Suns' },
  card: {
    id: '6abb8c26dd7e8f20d7d50751',
    cardUID: '319685377',
    title: 'Maul',
    subtitle: 'Collective Ambition',
    types: [{ name: 'Leader', isLeader: true }],
    keywords: [{ name: 'Overwhelm' }],
    reverse: { cost: 7, keywords: [{ name: 'Overwhelm' }, { name: 'Raid' }] },
  },
  ...changes,
})

test.group("Reading the publisher's card database", () => {
  test('a printing from before the move keeps the id the catalog knows', ({ assert }) => {
    const printing = printingOf(document(), 'en')!

    assert.equal(printing.cardUid, '0319685377')
    assert.include(printing.mainUids, '0319685377')
    assert.isTrue(printing.isPlain)
  })

  test('a printing added since the move goes by its own id', ({ assert }) => {
    const printing = printingOf(
      document({ legacyUid: null, printingType: { slug: 'variant' } }),
      'en'
    )!

    assert.equal(printing.cardUid, '6abb9a86ec4dc2579c2843ad')
    assert.isFalse(printing.isPlain)
  })

  test('the two sides of a leader are read as one card', ({ assert }) => {
    const printing = printingOf(document(), 'en')!

    assert.equal(printing.cost, 7)
    assert.deepEqual(printing.keywords, ['Overwhelm', 'Raid'])
  })

  test('sets and printings renamed by the move keep the name they had here', ({ assert }) => {
    const weekly = printingOf(document({ set: { code: 'JTLWP' } }), 'en')!
    const gold = printingOf(
      document({ variantType: { name: 'Serialized Prestige - Yellow Gold' } }),
      'en'
    )!

    assert.equal(weekly.set, 'JTLP')
    assert.equal(gold.variantType, 'Serialized Prestige Gold')
  })

  test('a leader stored on its side says so after the address', ({ assert }) => {
    const tall = { url: 'https://cdn/Han Solo-400x559.webp', width: 400, height: 559 }
    const side = (orientation: string) => ({ orientation, cardImage: { sizes: { w400: tall } } })
    const printing = printingOf(
      document({ ...side('horizontal'), reverse: side('vertical') }),
      'en'
    )!

    assert.equal(printing.frontArt, 'https://cdn/Han%20Solo-400x559.webp#turned')
    assert.equal(printing.backArt, 'https://cdn/Han%20Solo-400x559.webp')
  })

  test('the rules text loses its markup and spells its icons', ({ assert }) => {
    const html =
      '<div><p><strong>Action [</strong><i class="lexical-icon icon-exhaust" data-icon="exhaust">exhaust</i>' +
      '<strong>]:</strong> Draw a card &amp; discard one.</p><p>Raid 1</p></div>'

    assert.equal(plainText(html, 'en'), 'Action [Exhaust]: Draw a card & discard one.\nRaid 1')
    assert.equal(plainText(html, 'it'), 'Action [Esaurire]: Draw a card & discard one.\nRaid 1')
    assert.isNull(plainText('', 'en'))
  })

  test('an icon against a word is spelled apart from it', ({ assert }) => {
    const icon = (name: string) => `<i class="lexical-icon icon-${name}" data-icon="${name}">x</i>`

    assert.equal(
      plainText(
        `<p>It costs${icon('cost_1')}less, [${icon('cost_2')}${icon('command')}].</p>`,
        'en'
      ),
      'It costs 1 resource less, [2 resources Command].'
    )
  })

  test('a leader that is never deployed has no figures', ({ assert }) => {
    const card = { id: 'x', title: 'X', types: [{ name: 'Leader', isLeader: true }] }
    const printing = printingOf(document({ card: { ...card, cost: 0, power: 0, hp: 0 } }), 'en')!

    assert.isNull(printing.cost)
    assert.isNull(printing.power)
    assert.isNull(printing.hp)
  })

  test('a base has no cost and an event no power, though the feed writes a zero', ({ assert }) => {
    const typed = (type: string) =>
      document({ card: { id: 'x', title: 'X', types: [{ name: type }], cost: 0, power: 0, hp: 0 } })

    assert.isNull(printingOf(typed('Base'), 'en')!.cost)
    assert.isNull(printingOf(typed('Event'), 'en')!.power)
    assert.equal(printingOf(typed('Unit'), 'en')!.power, 0)
  })
})
