import { test } from '@japa/runner'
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
    assert.equal(siteReportDescription({ errors: [], usage: null }), '')
  })

  test('each problem says where it happened and how often', ({ assert }) => {
    const text = siteReportDescription({
      errors: [problem('TypeError: `x` is null', 14), problem('RangeError')],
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
    const text = siteReportDescription({ errors, usage: null })

    assert.include(text, '40 errori nuovi')
    assert.include(text, 'e altri')
    assert.notInclude(text, 'Error number 39')
  })

  test('the visits are read against the week before', ({ assert }) => {
    const text = siteReportDescription({ errors: [], usage: USAGE })

    assert.include(text, '120 visite (80 la settimana prima)')
    assert.include(text, '70% da telefono')
    assert.include(text, '`/meta` 90')
  })
})
