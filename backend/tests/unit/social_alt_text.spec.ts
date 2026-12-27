import { test } from '@japa/runner'
import { altTextOf } from '#managers/social/alt_text'
import type { ListedCard, ListSlide } from '#constants/social'

const listed = (name: string, quantity: number, playedBy: number | null = null): ListedCard => ({
  name,
  quantity,
  playedBy,
  art: null,
  card: null,
})

const LIST: ListSlide = {
  kind: 'list',
  player: 'Ada',
  feat: 'won the Planetary Qualifier in Turin, Italy',
  record: '7-0',
  deck: { leader: 'Hera Syndulla', base: 'Command', aspect: 'Command', art: null },
  baseCard: 'Echo Base',
  main: [listed('Ghost Crew', 3)],
  side: [listed('Spare Part', 2, 4)],
  others: 40,
}

test.group('Alt text of a picture', () => {
  test('a list is read out card by card, sideboard included', async ({ assert }) => {
    const text = altTextOf(LIST)
    assert.include(text, 'Ada won the Planetary Qualifier in Turin, Italy')
    assert.include(text, 'Main deck: 3 Ghost Crew')
    assert.include(text, 'Sideboard: 2 Spare Part')
  })

  test('it stays within what Instagram takes', async ({ assert }) => {
    const main = Array.from({ length: 60 }, (_, index) =>
      listed(`A Card With Quite a Long Name ${index}`, 3)
    )
    assert.isAtMost(altTextOf({ ...LIST, main }).length, 1_000)
  })
})
