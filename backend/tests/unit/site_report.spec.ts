import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { siteReportDescription } from '#services/discord_service'
import type { UsageReport } from '#managers/usage_manager'

const problem = (message: string, occurrences = 1) => ({
  source: 'browser',
  message,
  route: '/meta',
  occurrences,
})

const USAGE: UsageReport = {
  days: [],
  totals: { visitors: 120, views: 600, phone: 70 },
  previous: { visitors: 80, views: 300, phone: 60 },
  pages: [{ route: '/meta', views: 300, visitors: 90 }],
  addresses: [],
  referrers: [],
  features: [],
  missing: [],
  emptySearches: [],
  slow: [],
}

test.group('Morning report', () => {
  test('a quiet day has nothing to say', ({ assert }) => {
    assert.equal(siteReportDescription({ errors: [], missingBackup: null, usage: null }), '')
  })

  test('each problem says where it happened and how often', ({ assert }) => {
    const text = siteReportDescription({
      errors: [problem('TypeError: `x` is null', 14), problem('RangeError')],
      missingBackup: null,
      usage: null,
    })

    assert.include(text, '2 errori nuovi')
    assert.include(text, "`TypeError: 'x' is null`")
    assert.include(text, '/meta')
    assert.include(text, '14 volte')
    assert.include(text, 'una volta')
  })

  test('a flood of problems is named and counted, not listed whole', ({ assert }) => {
    const errors = Array.from({ length: 40 }, (_, index) => problem(`Error number ${index}`))
    const text = siteReportDescription({ errors, missingBackup: null, usage: null })

    assert.include(text, '40 errori nuovi')
    assert.include(text, 'e altri')
    assert.notInclude(text, 'Error number 39')
  })

  test('the visits are read against the week before', ({ assert }) => {
    const text = siteReportDescription({ errors: [], missingBackup: null, usage: USAGE })

    assert.include(text, '120 visite (80 la settimana prima)')
    assert.include(text, '70% da telefono')
    assert.include(text, '`/meta` 90')
  })

  test('a night without a copy of the database is said first, with the day of the last one', ({
    assert,
  }) => {
    const last = DateTime.fromISO('2027-01-03T05:00:00Z')
    const text = siteReportDescription({
      errors: [problem('RangeError')],
      missingBackup: { last },
      usage: null,
    })

    assert.isTrue(text.startsWith('**Stanotte il database non è stato copiato**'))
    assert.include(text, "l'ultima copia è del 3 gennaio")
    assert.include(text, 'Un errore nuovo')
  })

  test('a database that was never copied has no day to give', ({ assert }) => {
    const text = siteReportDescription({ errors: [], missingBackup: { last: null }, usage: null })

    assert.include(text, 'non ne esiste nessuna copia')
  })
})
