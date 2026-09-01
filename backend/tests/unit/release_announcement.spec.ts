import { test } from '@japa/runner'
import { releaseDescription } from '#services/discord_service'
import type { ReleaseNotes } from '#constants/releases'

const NOTES: ReleaseNotes = {
  en: [{ heading: 'Added', items: ['a run on the decklist page'] }],
  it: [
    { heading: 'Aggiunto', items: ['il percorso nella pagina decklist'] },
    { heading: 'Corretto', items: ['la data di un ban', 'un riquadro storto'] },
  ],
}

test.group('Release announcement', () => {
  test('carries every language the release was written in', ({ assert }) => {
    const text = releaseDescription(NOTES)

    assert.include(text, 'il percorso nella pagina decklist')
    assert.include(text, 'a run on the decklist page')
  })

  test('opens each language with its own flag, primary first', ({ assert }) => {
    const text = releaseDescription(NOTES)

    assert.isBelow(text.indexOf('\u{1F1EE}\u{1F1F9}'), text.indexOf('\u{1F1EC}\u{1F1E7}'))
    assert.isTrue(text.startsWith('\u{1F1EE}\u{1F1F9}\n'))
  })

  test('writes every item of every section as a bullet', ({ assert }) => {
    const text = releaseDescription(NOTES)

    assert.include(text, '**Corretto**\n- la data di un ban\n- un riquadro storto')
  })

  test('a language nobody translated contributes nothing, not an empty heading', ({ assert }) => {
    const text = releaseDescription({ it: NOTES.it })

    assert.notInclude(text, '\u{1F1EC}\u{1F1E7}')
    assert.isFalse(text.trimEnd().endsWith('\u{1F1EE}\u{1F1F9}'))
  })

  test('a release with no notes at all says nothing', ({ assert }) => {
    assert.isEmpty(releaseDescription({}))
  })
})
