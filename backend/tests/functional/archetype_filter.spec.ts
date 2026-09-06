import { test } from '@japa/runner'
import { encodeListQuery } from '#constants/list_query'

/**
 * The two halves of an archetype, as filters on the decklist list.
 *
 * The archetype page and the standings group by a leader's label rather than by
 * its printing - two printings of one leader are one archetype to a reader - so
 * asking for "the lists of this archetype" has to ask the same question. Before
 * `leaderLabel` existed, only the base half could be asked for, and the page
 * would have listed every deck sharing the base whatever its leader.
 */
test.group('Archetype filters', () => {
  test('a leader label narrows the list to that leader', async ({ client, assert }) => {
    const all = await client.get('/api/v1/entries').qs({ perPage: 100 })
    all.assertStatus(200)

    const rows = (all.body() as unknown as { data: { leader: string }[] }).data
    const leader = rows.find((row) => row.leader && row.leader !== 'Unknown')?.leader
    if (!leader) return

    const response = await client.get('/api/v1/entries').qs({
      perPage: 100,
      q: encodeListQuery({
        filters: [{ field: 'leaderLabel', operator: 'eq', value: leader }],
        sort: [],
      }),
    })

    response.assertStatus(200)
    const filtered = (response.body() as unknown as { data: { leader: string }[] }).data
    assert.isNotEmpty(filtered)
    for (const row of filtered) assert.equal(row.leader, leader)
  })

  test('both halves together narrow to one archetype', async ({ client, assert }) => {
    const all = await client.get('/api/v1/entries').qs({ perPage: 100 })
    const rows = (all.body() as unknown as { data: { leader: string; base: string }[] }).data
    const deck = rows.find((row) => row.leader && row.base && row.leader !== 'Unknown')
    if (!deck) return

    const response = await client.get('/api/v1/entries').qs({
      perPage: 100,
      q: encodeListQuery({
        filters: [
          { field: 'leaderLabel', operator: 'eq', value: deck.leader },
          { field: 'baseArchetype', operator: 'eq', value: deck.base },
        ],
        sort: [],
      }),
    })

    response.assertStatus(200)
    const filtered = (response.body() as unknown as { data: { leader: string; base: string }[] })
      .data
    assert.isNotEmpty(filtered)
    for (const row of filtered) {
      assert.equal(row.leader, deck.leader)
      assert.equal(row.base, deck.base)
    }
  })
})
