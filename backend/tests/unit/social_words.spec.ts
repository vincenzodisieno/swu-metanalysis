import { test } from '@japa/runner'
import { ordinal } from '#managers/social/words'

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
})
