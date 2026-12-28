import { test } from '@japa/runner'
import {
  choiceForLanguage,
  choiceForTimeZone,
  readPriceChoice,
  writePriceChoice,
} from '#constants/price_choice'
import { pricesOfCopies, sumPrices } from '#constants/prices'

test.group('Which prices a reader starts from', () => {
  test('{zone} reads {source} in {currency}')
    .with([
      { zone: 'Europe/Rome', source: 'cardmarket', currency: 'EUR' },
      { zone: 'Europe/London', source: 'cardmarket', currency: 'GBP' },
      { zone: 'Europe/Warsaw', source: 'cardmarket', currency: 'PLN' },
      { zone: 'America/New_York', source: 'tcgplayer', currency: 'USD' },
      { zone: 'America/Toronto', source: 'tcgplayer', currency: 'CAD' },
      { zone: 'Australia/Sydney', source: 'tcgplayer', currency: 'AUD' },
      { zone: 'Asia/Tokyo', source: 'tcgplayer', currency: 'USD' },
      { zone: undefined, source: 'cardmarket', currency: 'EUR' },
    ])
    .run(({ assert }, { zone, source, currency }) => {
      assert.deepEqual(choiceForTimeZone(zone) as object, { source, currency })
    })

  test('a language names a country only when it carries one', ({ assert }) => {
    assert.equal(choiceForLanguage('en-US,en;q=0.9').currency, 'USD')
    assert.equal(choiceForLanguage('en-GB,en;q=0.9').currency, 'GBP')
    assert.equal(choiceForLanguage('it,en-US;q=0.7').currency, 'EUR')
    assert.equal(choiceForLanguage(null).source, 'cardmarket')
  })

  test('a cookie is read back, and one that makes no sense is no choice', ({ assert }) => {
    const choice = { source: 'tcgplayer', currency: 'GBP' } as const
    assert.deepEqual(readPriceChoice(writePriceChoice(choice)), choice)
    for (const cookie of [undefined, '', 'ebay.EUR', 'cardmarket.LIRE']) {
      assert.isNull(readPriceChoice(cookie))
    }
  })
})

test.group('Adding prices up', () => {
  test('each market is added on its own, and one with nothing has no total', ({ assert }) => {
    const cheap = { cardmarket: 0.1, tcgplayer: null }
    const dear = { cardmarket: 0.2, tcgplayer: null }
    assert.deepEqual(sumPrices([cheap, dear]), { cardmarket: 0.3, tcgplayer: null })
    assert.deepEqual(pricesOfCopies(dear, 3), { cardmarket: 0.6, tcgplayer: null })
    assert.isNull(pricesOfCopies(dear, 0).cardmarket)
  })
})
