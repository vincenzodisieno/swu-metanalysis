import { test } from '@japa/runner'
import { SITEMAP_RESOURCES } from '#managers/sitemap_manager'

/**
 * The two columns a sitemap needs, for every row there is.
 *
 * What is asserted here is the contract the frontend writes XML against: which
 * resources exist, that a segment is a list of ids with a date, and that the
 * order does not depend on anything that changes - a row moving between
 * segments is a row a crawler sees twice and then not at all.
 */
test.group('Sitemap', () => {
  test('names every resource that has pages of its own', async ({ client, assert }) => {
    const response = await client.get('/api/v1/sitemap')

    response.assertStatus(200)
    const counts = (response.body() as unknown as { data: Record<string, number> }).data
    assert.deepEqual(Object.keys(counts).sort(), [...SITEMAP_RESOURCES].sort())
    for (const value of Object.values(counts)) assert.isNumber(value)
  })

  test('a segment is ids and dates, in id order', async ({ client, assert }) => {
    const response = await client.get('/api/v1/sitemap/tournaments')

    response.assertStatus(200)
    const rows = (response.body() as unknown as { data: { id: number; changed: string | null }[] })
      .data
    assert.isArray(rows)

    const ids = rows.map((row) => row.id)
    assert.deepEqual(
      ids,
      [...ids].sort((a, b) => a - b)
    )
  })

  test('the archetypes are listed as pairs rather than ids', async ({ client, assert }) => {
    const response = await client.get('/api/v1/sitemap/archetypes')

    response.assertStatus(200)
    const rows = (
      response.body() as unknown as {
        data: { leader: string; base: string; changed: string | null }[]
      }
    ).data
    assert.isArray(rows)

    for (const row of rows) {
      assert.isString(row.leader)
      assert.isString(row.base)
      // The pair that resolved to nothing is not an archetype and has no page.
      assert.isFalse(row.leader === 'Unknown' && row.base === 'Unknown')
    }

    // One entry per pair: a repeated pair would be a repeated address.
    const keys = rows.map((row) => `${row.leader}||${row.base}`)
    assert.equal(new Set(keys).size, keys.length)
  })

  test('an unknown resource is not found rather than empty', async ({ client }) => {
    const response = await client.get('/api/v1/sitemap/nonsense')

    response.assertStatus(404)
  })

  test('a page past the end is empty rather than an error', async ({ client, assert }) => {
    const response = await client.get('/api/v1/sitemap/tournaments').qs({ page: 9999 })

    response.assertStatus(200)
    assert.isEmpty((response.body() as unknown as { data: unknown[] }).data)
  })
})
