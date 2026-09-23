import { test } from '@japa/runner'
import { parseDeckName, parseDecklist, parseDecklistPage } from '#managers/scraper_manager'
import { cardKey, meleeSlug } from '#constants/cards'

test.group('Reading a melee decklist', () => {
  test('a list nobody named is no list at all', ({ assert }) => {
    // What melee writes for a registration with no name typed into it.
    assert.deepEqual(parseDeckName('Decklist'), { leader: 'Unknown', base: 'Unknown' })
    assert.deepEqual(parseDeckName('  deck list '), { leader: 'Unknown', base: 'Unknown' })
    assert.deepEqual(parseDeckName('Untitled'), { leader: 'Unknown', base: 'Unknown' })
    // melee writes it in the reader's language; this one reached the archive.
    assert.deepEqual(parseDeckName('Lista de baraja'), { leader: 'Unknown', base: 'Unknown' })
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
      state: 'absent',
      declared: null,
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
      state: 'complete',
      declared: null,
    })
  })

  /**
   * The title belongs to the player, and some of them write the whole deck into
   * it. This one is real, from the archive.
   */
  test('a title that is not a card name does not become an archetype', ({ assert }) => {
    const written =
      '0-0-0, Translation and Torture & Blockade Runner & BT-1, Blastomech & ' +
      'Collateral Damage & Craving Power & Defiant Hammerhead - 47, Exclamation:'

    assert.deepEqual(parseDeckName(written), { leader: 'Unknown', base: 'Unknown' })
  })

  test('a full citation is stripped back to the card it names', ({ assert }) => {
    // Two shapes, both from real exports. The second carries the rarity between
    // dashes and used to leave the whole citation in the name.
    assert.equal(cardKey('135/257 Dark Maul, Se Venge Enfin'), cardKey('Dark Maul, Se Venge Enfin'))
    assert.equal(cardKey('009/264 - S - Dark Maul, Sith Avéré'), cardKey('Dark Maul, Sith Avéré'))
  })

  test('a leader spelled in another language, or with a typo, still passes', ({ assert }) => {
    // The rule is structural on purpose: a leader is not required to resolve
    // against the catalog, or a whole language of decklists would be lost.
    assert.deepEqual(parseDeckName('Dark Maul, Se Venge Enfin - Complexe de Securite'), {
      leader: 'Dark Maul, Se Venge Enfin',
      base: 'Complexe de Securite',
    })
  })
})

/** The four things a decklist page says that its text block does not. */
const page = (options: {
  invalid?: boolean
  deck?: number
  side?: number
  categories?: [string, [number, string, string][]][]
}) => {
  const header =
    options.deck === undefined
      ? ''
      : `<span class="text-nowrap">Deck: ${options.deck} cards</span>` +
        `<span class="text-nowrap">Sideboard: ${options.side ?? 0} cards</span>`

  const warning = options.invalid
    ? '<i class="fa-solid fa-exclamation-triangle mr-2"></i> -->Not Valid</span>'
    : ''

  const body = (options.categories ?? [])
    .map(
      ([title, records]) =>
        `<div class="decklist-category-title">${title}</div>` +
        records
          .map(
            ([quantity, slug, label]) =>
              '<div class="decklist-record">' +
              `<span class="decklist-record-quantity">${quantity}</span>` +
              `<a class="decklist-record-name" href="/Card/View/${slug}?game=StarWarsUnlimited">${label}</a>` +
              '</div>'
          )
          .join('')
    )
    .join('')

  return `<html><body>${header}${warning}${body}</body></html>`
}

test.group('Reading a melee decklist page', () => {
  test('the zones come from the categories, not from words in a text block', ({ assert }) => {
    const parsed = parseDecklistPage(
      page({
        deck: 3,
        side: 2,
        categories: [
          ['Leader (1)', [[1, 'dedrameero-notwastingtime', 'Dedra Meero | Not Wasting Time']]],
          ['Base (1)', [[1, 'colossus', 'Colossus']]],
          ['Ground Unit (3)', [[3, 'marrok-mysteriouswarrior', 'Marrok | Mysterious Warrior']]],
          ['Sideboard (2)', [[2, 'waylay', 'Waylay']]],
        ],
      })
    )

    assert.equal(parsed.leader, 'Dedra Meero | Not Wasting Time')
    assert.equal(parsed.leaderSlug, 'dedrameero-notwastingtime')
    assert.equal(parsed.base, 'Colossus')
    assert.deepEqual(parsed.mainDeck, [
      { name: 'Marrok | Mysterious Warrior', quantity: 3, slug: 'marrok-mysteriouswarrior' },
    ])
    assert.deepEqual(parsed.sideboard, [{ name: 'Waylay', quantity: 2, slug: 'waylay' }])
    assert.equal(parsed.state, 'complete')
  })

  /**
   * A heading nobody predicted is still the main deck: listing the types we know
   * would mean a new set quietly losing its cards.
   */
  test('a card type we have never seen still lands in the main deck', ({ assert }) => {
    const parsed = parseDecklistPage(
      page({
        deck: 2,
        categories: [['Something New (2)', [[2, 'vanquish', 'Vanquish']]]],
      })
    )

    assert.lengthOf(parsed.mainDeck, 1)
    assert.equal(parsed.state, 'complete')
  })

  test('a list melee marks Not Valid keeps its names and loses its cards', ({ assert }) => {
    const parsed = parseDecklistPage(
      page({
        invalid: true,
        deck: 0,
        categories: [
          ['Leader (1)', [[1, 'cadbane-stillfasterthanyou', 'Cad Bane | Still Faster than You']]],
          ['Ground Unit (2)', [[2, 'vanquish', 'Vanquish']]],
        ],
      })
    )

    assert.equal(parsed.state, 'invalid')
    assert.equal(parsed.leader, 'Cad Bane | Still Faster than You')
    assert.isEmpty(parsed.mainDeck)
  })

  /** melee's own tally against ours: the half that catches a list read short. */
  test('fewer cards than melee declares is a partial list', ({ assert }) => {
    const parsed = parseDecklistPage(
      page({
        deck: 50,
        categories: [['Ground Unit (3)', [[3, 'vanquish', 'Vanquish']]]],
      })
    )

    assert.equal(parsed.state, 'partial')
    assert.deepEqual(parsed.declared, { main: 50, side: 0 })
  })

  test('a page with no rendered list falls back to the text block', ({ assert }) => {
    const html = `<pre id="decklist-text">MainDeck\n3 Vanquish</pre>`

    const parsed = parseDecklistPage(html)

    assert.deepEqual(parsed.mainDeck, [{ name: 'Vanquish', quantity: 3 }])
    assert.isNull(parsed.leaderSlug)
  })

  test('the slug we compute matches the one melee links', ({ assert }) => {
    assert.equal(meleeSlug('Pre Vizsla', 'Strong-Willed Ruler'), 'previzsla-strongwilledruler')
    assert.equal(meleeSlug('Owen Lars', 'Devoted Uncle'), 'owenlars-devoteduncle')
    assert.equal(meleeSlug('Condemn', null), 'condemn')
    // A transforming leader is one name to a player and two to the catalog.
    assert.equal(
      meleeSlug('Chancellor Palpatine // Darth Sidious', 'Playing Both Sides'),
      'chancellorpalpatine-playingbothsides'
    )
  })
})
