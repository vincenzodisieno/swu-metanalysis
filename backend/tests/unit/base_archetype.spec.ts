import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { baseArchetype, baseArchetypeSql } from '#constants/star_wars'

/**
 * The two spellings of one rule, checked against each other.
 *
 * `baseArchetype` labels a deck on the detail pages and `baseArchetypeSql`
 * groups it in every query that ranks archetypes, so a difference between them
 * is one deck appearing under two names depending on which page you opened.
 */
async function viaSql(card: {
  id: number | null
  name: string
  rarity: string | null
  set: string
  aspects: string[]
}): Promise<string> {
  const expression = baseArchetypeSql('b', ':fallback')
  const rows = await db.rawQuery(
    `select ${expression} as archetype from (
       select :id::int as id, :name::text as name, :rarity::text as rarity,
              :set::text as set, :aspects::jsonb as aspects
     ) b`,
    {
      id: card.id,
      name: card.name,
      rarity: card.rarity,
      set: card.set,
      aspects: JSON.stringify(card.aspects),
      fallback: 'RAW SCRAPED NAME',
    }
  )

  return rows.rows[0].archetype
}

test.group('Base archetype', () => {
  test('a common base is its aspect', async ({ assert }) => {
    const card = {
      id: 1,
      name: 'Capital City',
      rarity: 'Common',
      set: 'SOR',
      aspects: ['Vigilance'],
    }

    assert.equal(baseArchetype(card), 'Vigilance')
    assert.equal(await viaSql(card), 'Vigilance')
  })

  test('a common base in LOF carries the Force suffix', async ({ assert }) => {
    const card = { id: 1, name: 'Whatever', rarity: 'Common', set: 'LOF', aspects: ['Command'] }

    assert.equal(baseArchetype(card), 'Command Force')
    assert.equal(await viaSql(card), 'Command Force')
  })

  test('a rare base names the archetype itself', async ({ assert }) => {
    const card = {
      id: 1,
      name: 'Security Complex',
      rarity: 'Rare',
      set: 'SOR',
      aspects: ['Vigilance'],
    }

    assert.equal(baseArchetype(card), 'Security Complex')
    assert.equal(await viaSql(card), 'Security Complex')
  })

  test('a base that resolved with no aspect keeps its catalog name', async ({ assert }) => {
    // Lake Country, the one printed base with no aspect at all. Read as
    // unresolved, the query answered with whatever the standings had written.
    const card = { id: 1, name: 'Lake Country', rarity: 'Rare', set: 'JTL', aspects: [] }

    assert.equal(baseArchetype(card), 'Lake Country')
    assert.equal(await viaSql(card), 'Lake Country')
  })

  test('only a base that resolved to nothing falls back to the scraped name', async ({
    assert,
  }) => {
    const unresolved = { id: null, name: '', rarity: null, set: '', aspects: [] }

    assert.equal(await viaSql(unresolved), 'RAW SCRAPED NAME')
  })
})
