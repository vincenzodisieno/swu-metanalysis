import { test } from '@japa/runner'
import { resolveLocale } from '#services/locale_service'

test.group('Request locale', () => {
  test("the client's own choice wins over the browser's", ({ assert }) => {
    assert.equal(resolveLocale('it', 'de-DE,de;q=0.9,en;q=0.8'), 'it')
  })

  test('falls back to what the browser prefers when nothing was chosen', ({ assert }) => {
    assert.equal(resolveLocale(null, 'fr-CA,fr;q=0.9,en;q=0.8'), 'fr')
  })

  test('reads past a language the catalog is not printed in', ({ assert }) => {
    assert.equal(resolveLocale(null, 'ja,pt;q=0.9,es;q=0.8'), 'es')
  })

  test('English when neither says anything the catalog knows', ({ assert }) => {
    assert.equal(resolveLocale(null, null), 'en')
    assert.equal(resolveLocale('klingon', 'ja,ko;q=0.9'), 'en')
  })
})
