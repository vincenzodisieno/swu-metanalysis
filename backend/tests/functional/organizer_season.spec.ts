import { test } from '@japa/runner'
import Organizer from '#models/organizer'
import Player from '#models/player'
import type { Season } from '#managers/organizer_manager'
import { beats, bye, createEvent, enter, HERA, THRAWN } from './small_field.js'

const dataOf = <T>(body: unknown): T => (body as { data: T }).data

test.group('Organizer season', () => {
  test('adds up the events of one expansion, byes counted as points only', async ({
    client,
    assert,
  }) => {
    const shop = await Organizer.create({
      meleeId: Date.now() % 1_000_000_000,
      name: 'League Shop',
    })
    const ann = await Player.create({ name: 'Ann Season' })
    const bob = await Player.create({ name: 'Bob Season' })

    for (const date of ['2026-06-06', '2026-06-13']) {
      const event = await createEvent('Leagueland', { date })
      await event.tournament.merge({ organizerId: shop.id }).save()
      const first = await enter(event, HERA, { rank: 1, player: ann })
      const second = await enter(event, THRAWN, { rank: 2, player: bob })
      await beats(event, first, second)
      await bye(event, second)
    }

    const response = await client.get(`/api/v1/organizers/${shop.id}/season`)
    response.assertStatus(200)
    const season = dataOf<Season>(response.body())

    assert.equal(season.set, 'LAW')
    assert.equal(season.events, 2)
    assert.containsSubset(season.standings, [
      { name: 'Ann Season', events: 2, points: 6, wins: 2, losses: 0, titles: 2 },
      { name: 'Bob Season', events: 2, points: 6, wins: 0, losses: 2, bestPlacement: 2 },
    ])
    assert.equal(season.standings[0].name, 'Ann Season')
  })
})
