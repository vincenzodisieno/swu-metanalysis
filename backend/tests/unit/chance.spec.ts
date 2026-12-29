import { test } from '@japa/runner'
import { beyondChance } from '#constants/chance'

const LARGE = 2_000

test.group('Beyond chance', () => {
  test('one deck in twelve is what one in twelve of the field looks like', ({ assert }) => {
    assert.isNull(beyondChance({ seen: 1, drawn: 12 }, { share: 0.0835, field: LARGE }))
    assert.isNull(beyondChance({ seen: 0, drawn: 12 }, { share: 0.0835, field: LARGE }))
  })

  test('the same shares in a larger room do say something', ({ assert }) => {
    const field = { share: 0.08, field: LARGE }
    assert.equal(beyondChance({ seen: 0, drawn: 120 }, field), 'less')
    assert.equal(beyondChance({ seen: 22, drawn: 120 }, field), 'more')
    assert.isNull(beyondChance({ seen: 12, drawn: 120 }, field))
  })

  test('a share read over a few lists proves less', ({ assert }) => {
    const seen = { seen: 5, drawn: 30 }
    assert.equal(beyondChance(seen, { share: 0.04, field: LARGE }), 'more')
    assert.isNull(beyondChance(seen, { share: 0.04, field: 25 }))
  })

  test('a room of thousands, and a card in every list', ({ assert }) => {
    assert.isNull(beyondChance({ seen: 2_990, drawn: 3_000 }, { share: 0.997, field: LARGE }))
    assert.equal(
      beyondChance({ seen: 1_500, drawn: 3_000 }, { share: 0.997, field: LARGE }),
      'less'
    )
  })
})
