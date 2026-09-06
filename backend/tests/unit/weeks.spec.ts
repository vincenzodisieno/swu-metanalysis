import { test } from '@japa/runner'
import {
  isIsoDate,
  nextWeek,
  previousWeek,
  weekEnd,
  weekendOf,
  weekRange,
  weekStart,
} from '#constants/weeks'

test.group('Tournament weeks', () => {
  test('a whole weekend belongs to one week', ({ assert }) => {
    // Saturday and Sunday of the same weekend, which is the case the boundary
    // exists to protect: split, the two halves of an event weekend would be
    // reported as two different weeks.
    assert.equal(weekStart('2026-08-29'), '2026-08-24')
    assert.equal(weekStart('2026-08-30'), '2026-08-24')
  })

  test('the week runs Monday to Sunday', ({ assert }) => {
    assert.equal(weekStart('2026-08-24'), '2026-08-24')
    assert.equal(weekEnd('2026-08-24'), '2026-08-30')
    assert.deepEqual(weekRange('2026-08-27'), { from: '2026-08-24', to: '2026-08-30' })
  })

  test('a week is named after its Saturday', ({ assert }) => {
    assert.equal(weekendOf('2026-08-24'), '2026-08-29')
    assert.equal(weekendOf('2026-08-30'), '2026-08-29')
  })

  test('walking back and forward lands on Mondays', ({ assert }) => {
    assert.equal(previousWeek('2026-08-30'), '2026-08-17')
    assert.equal(nextWeek('2026-08-24'), '2026-08-31')
    assert.equal(weekStart(nextWeek('2026-08-24')), '2026-08-31')
  })

  test('a year boundary is still one week', ({ assert }) => {
    // 2027-01-01 is a Friday: its week opened in the previous year.
    assert.equal(weekStart('2027-01-01'), '2026-12-28')
    assert.equal(weekEnd('2026-12-28'), '2027-01-03')
  })

  test('only a real day is a day', ({ assert }) => {
    assert.isTrue(isIsoDate('2026-08-30'))
    assert.isFalse(isIsoDate('2026-8-3'))
    assert.isFalse(isIsoDate('yesterday'))
    assert.isFalse(isIsoDate(20260830))
  })
})
