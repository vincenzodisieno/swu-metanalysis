import { test } from '@japa/runner'
import { parseDeckName, parseDecklist } from '#managers/scraper_manager'

test.group('Reading a melee decklist', () => {
  test('a list nobody named is no list at all', ({ assert }) => {
    // What melee writes for a registration with no name typed into it.
    assert.deepEqual(parseDeckName('Decklist'), { leader: 'Unknown', base: 'Unknown' })
    assert.deepEqual(parseDeckName('  deck list '), { leader: 'Unknown', base: 'Unknown' })
    assert.deepEqual(parseDeckName('Untitled'), { leader: 'Unknown', base: 'Unknown' })
  })

  test('a real name still splits into leader and base', ({ assert }) => {
    assert.deepEqual(parseDeckName('Obi-Wan Kenobi, Following Fate - Security Complex'), {
      leader: 'Obi-Wan Kenobi, Following Fate',
      base: 'Security Complex',
    })
  })

  test('a list with no MainDeck heading is read as no list', ({ assert }) => {
    /*
     * The real shape of a broken export: one heading, then the whole deck under
     * it. Read line by line the leader ends up being the last card printed.
     */
    const broken = [
      'Leader',
      '1 HK-47 | Exclamation: Die, Meatbag!',
      '2 Imperial Dark Trooper',
      '3 GNK Power Droid',
      '2 Persecutor | Fire Over Scarif',
    ].join('\n')

    assert.deepEqual(parseDecklist(broken), {
      leader: 'Unknown',
      base: 'Unknown',
      mainDeck: [],
      sideboard: [],
    })
  })

  test('a whole list is read as it always was', ({ assert }) => {
    const good = [
      'Leader',
      '1 Luke Skywalker | Faithful Friend',
      'Base',
      '1 Security Complex',
      'MainDeck',
      '3 Vanquish',
      'Sideboard',
      '2 Waylay',
    ].join('\n')

    assert.deepEqual(parseDecklist(good), {
      leader: 'Luke Skywalker | Faithful Friend',
      base: 'Security Complex',
      mainDeck: [{ name: 'Vanquish', quantity: 3 }],
      sideboard: [{ name: 'Waylay', quantity: 2 }],
    })
  })
})
