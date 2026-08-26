import { test } from '@japa/runner'
import { parseMeleeFormat } from '#managers/scraper_manager'

/**
 * The real headline, trimmed to the surrounding paragraph. melee prints the
 * format nowhere else, and the shape of this block is the whole contract - so
 * these are copied from live pages rather than invented.
 */
const headline = (fields: string) =>
  `<div><p id="tournament-headline-platform">Tournament Type: Tabletop</p>
   <p id="tournament-headline-registration">
     Free to Play | <i class="fa fa-user-check mr-1"></i>Invite Only |
     ${fields} |
     <i class="fa fa-info-circle mr-1"></i>Ended |
     <i class="fa fa-user mr-1"></i>126 of 5000 Enrolled Players
   </p></div>`

test.group('parseMeleeFormat', () => {
  test('reads the format melee states', ({ assert }) => {
    assert.equal(parseMeleeFormat(headline('Format: Eternal')), 'Eternal')
    assert.equal(parseMeleeFormat(headline('Format: Premier')), 'Premier')
  })

  test('files sealed and draft under Limited', ({ assert }) => {
    assert.equal(parseMeleeFormat(headline('Format: Sealed')), 'Limited')
    assert.equal(parseMeleeFormat(headline('Format: Draft')), 'Limited')
  })

  test('a sealed event that drafts later is still Limited', ({ assert }) => {
    // How every Limited Regional Championship is published: no constructed
    // format anywhere in the list.
    assert.equal(parseMeleeFormat(headline('Format: Sealed, Draft')), 'Limited')
  })

  test('a constructed format wins over the drafted rounds beside it', ({ assert }) => {
    // The 2026 Galactic Championship. Read as Limited it filed the year's
    // biggest Premier event away from every other Premier result.
    assert.equal(parseMeleeFormat(headline('Format: Draft, Premier, Draft2')), 'Premier')
    assert.equal(parseMeleeFormat(headline('Format: Draft, Eternal')), 'Eternal')
  })

  test('keeps the caller guess when the headline says nothing', ({ assert }) => {
    assert.isUndefined(parseMeleeFormat(headline('Invite Only')))
    assert.isUndefined(parseMeleeFormat('<html><body>no headline here</body></html>'))
  })

  test('ignores FreeForm, which names no official format', ({ assert }) => {
    // What store-level events are published as. Reading it as Premier would
    // overwrite competitivehub's guess with one that knows strictly less.
    assert.isUndefined(parseMeleeFormat(headline('Format: FreeForm')))
  })

  test('does not read a format out of the rest of the page', ({ assert }) => {
    // "Eternal" turns up in shop names and event titles; only the headline counts.
    assert.isUndefined(
      parseMeleeFormat('<h1>Eternal Games Store Showdown</h1><p>Format: nothing</p>')
    )
  })
})
