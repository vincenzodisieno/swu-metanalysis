import { test } from '@japa/runner'
import { parseMeleeRounds } from '#managers/scraper_manager'

/**
 * The page lists the rounds twice - once for the standings, with whether each
 * is over, and once for the pairings, with whether each has started - and the
 * second list must not overwrite what the first one said.
 */
const page = (standings: [string, string, string | null][]) => `
  <div id="standings-round-selector-container" class="round-selector-container">
    ${standings
      .map(
        ([id, name, completed]) =>
          `<button class="btn btn-gray round-selector" data-id="${id}" data-name="${name}"${
            completed === null ? '' : ` data-is-completed="${completed}"`
          }>${name}</button>`
      )
      .join('\n')}
  </div>
  <div id="pairings-round-selector-container" class="round-selector-container">
    ${standings
      .map(
        ([id, name]) =>
          `<button class="btn btn-gray round-selector" data-id="${id}" data-name="${name}" data-is-started="True">${name}</button>`
      )
      .join('\n')}
  </div>`

test.group('parseMeleeRounds', () => {
  test('reads which rounds of an event in progress are over', ({ assert }) => {
    const rounds = parseMeleeRounds(
      page([
        ['1', 'Round 1', 'True'],
        ['2', 'Round 2', 'True'],
        ['3', 'Round 3', 'False'],
        ['4', 'Finals', 'False'],
      ])
    )

    assert.deepEqual(rounds, [
      { id: '1', name: 'Round 1', completed: true },
      { id: '2', name: 'Round 2', completed: true },
      { id: '3', name: 'Round 3', completed: false },
      { id: '4', name: 'Finals', completed: false },
    ])
  })

  test('says nothing about a round no selector flags', ({ assert }) => {
    const rounds = parseMeleeRounds(page([['1', 'Round 1', null]]))

    assert.deepEqual(rounds, [{ id: '1', name: 'Round 1', completed: null }])
  })
})
