import { test } from '@japa/runner'
import { captionOf, inTurn, ordinal, withoutInvitation } from '#managers/social/words'

test.group('Social words', () => {
  test('a finish is written the way it is said', ({ assert }) => {
    const written = [1, 2, 3, 4, 11, 12, 13, 21, 22, 33, 61, 111, 112, 243].map(ordinal)
    assert.deepEqual(written, [
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '33rd',
      '61st',
      '111th',
      '112th',
      '243rd',
    ])
  })

  test('a subject that comes back after a week, or the day after, is said another way', ({
    assert,
  }) => {
    const ways = ['one', 'two', 'three']
    const said = ['2026-12-22', '2026-12-23', '2026-12-29'].map((day) => inTurn(day, ways))
    assert.notEqual(said[0], said[1])
    assert.notEqual(said[0], said[2])
  })

  test('each kind of post ends in its own way, and Discord does without', ({ assert }) => {
    const words = { opening: 'Look at this.', lines: ['One', 'Two'], italian: 'Guarda qui.' }
    const [matchups, countries] = [captionOf('matchups', words), captionOf('countries', words)]
    assert.include(matchups, 'Every matchup is on the site, link in bio.')
    assert.include(countries, 'Pick your country on the site, link in bio.')
    assert.equal(withoutInvitation(matchups), 'Look at this.\n\nOne\nTwo')
  })
})
