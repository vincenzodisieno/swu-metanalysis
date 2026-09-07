import { test } from '@japa/runner'
import { SCHEDULES } from '#constants/schedules'
import { JOB_DEFINITIONS } from '#jobs/registry'

/**
 * The declared cadence, checked against the jobs that exist.
 *
 * A schedule naming a job nobody registered is applied without complaint and
 * then never runs, which looks exactly like a job that runs and does nothing.
 */
test.group('Declared schedules', () => {
  test('every schedule names a job the registry knows', ({ assert }) => {
    const known = new Set(JOB_DEFINITIONS.map((definition) => definition.key))

    for (const entry of SCHEDULES) {
      assert.isTrue(known.has(entry.key), `no job registered for "${entry.key}"`)
    }
  })

  /** The id is `key:label`, so two entries sharing both would overwrite each other. */
  test('no two schedules share a key and a label', ({ assert }) => {
    const seen = new Set<string>()

    for (const entry of SCHEDULES) {
      const id = `${entry.key}:${entry.label}`
      assert.isFalse(seen.has(id), `two schedules would collide on "${id}"`)
      seen.add(id)
    }
  })

  test('every schedule carries five cron fields and a reason', ({ assert }) => {
    for (const entry of SCHEDULES) {
      assert.lengthOf(entry.cron.trim().split(/\s+/), 5, `"${entry.label}" is not a cron`)
      assert.isNotEmpty(entry.why, `"${entry.label}" does not say why it runs then`)
    }
  })

  /**
   * The one run whose window ends today: everything else wants yesterday,
   * because melee is filled in late.
   */
  test('only the weekend run reads the day in progress', ({ assert }) => {
    const live = SCHEDULES.filter((entry) => entry.payload?.through === 'today')

    assert.lengthOf(live, 1)
    assert.equal(live[0].label, 'weekend')
  })

  test('the weekly report runs after both Monday imports', ({ assert }) => {
    const hourOf = (cron: string) => Number(cron.trim().split(/\s+/)[1])

    const report = SCHEDULES.find((entry) => entry.key === 'announce-weekly')
    const mondays = SCHEDULES.filter(
      (entry) => entry.key === 'import-melee' && !entry.cron.includes('6,0')
    )

    assert.isDefined(report)
    for (const entry of mondays) {
      assert.isAbove(
        hourOf(report!.cron),
        hourOf(entry.cron),
        `the report would post before "${entry.label}"`
      )
    }
  })
})
