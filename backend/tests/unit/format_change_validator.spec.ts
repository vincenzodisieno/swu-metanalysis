import { test } from '@japa/runner'
import { createFormatChangeValidator } from '#validators/format_change'

test.group('createFormatChangeValidator', () => {
  const payload = (extra: Record<string, unknown> = {}) => ({
    format: 'Premier',
    effectiveOn: '2026-09-01',
    kind: 'suspension',
    cardName: 'Cad Bane',
    ...extra,
  })

  test('accepts a calendar day and hands it on unchanged', async ({ assert }) => {
    const out = await createFormatChangeValidator.validate(payload())

    assert.equal(out.effectiveOn, '2026-09-01')
  })

  test('refuses anything carrying a clock', async ({ assert }) => {
    // A boundary with a time on it falls on either side of itself depending on
    // the reader's timezone, which is not a thing a period can survive.
    await assert.rejects(() =>
      createFormatChangeValidator.validate(payload({ effectiveOn: '2026-09-01T10:00:00Z' }))
    )
  })

  test('refuses a kind the game does not have', async ({ assert }) => {
    await assert.rejects(() => createFormatChangeValidator.validate(payload({ kind: 'forbidden' })))
  })
})
