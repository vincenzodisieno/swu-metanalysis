import { test } from '@japa/runner'
import type SocialPost from '#models/social_post'
import { messagesOf } from '#managers/social/discord'
import { captionOf } from '#managers/social/words'
import type { SocialKind, SocialSlide } from '#constants/social'

const NUMBER: SocialSlide = { kind: 'number', title: 'One', value: '1', text: 'one', note: 'one' }
const CLOSING: SocialSlide = { kind: 'closing', title: 'Did you get it?', text: 'link in bio' }

const post = (kind: SocialKind, caption: string, slides: SocialSlide[]) =>
  ({ kind, place: 'feed', key: 'k', caption, slides }) as SocialPost

test.group('Posts as Discord messages', () => {
  test('the answer of a quiz stays hidden until somebody clicks', async ({ assert }) => {
    const caption = captionOf('quiz', { opening: 'Which one is it?', italian: 'Qual è?' })
    const [message] = messagesOf([post('quiz', caption, [NUMBER, NUMBER, NUMBER, CLOSING])])
    assert.deepEqual(
      message.pictures.map(({ isHidden }) => isHidden),
      [false, true, true]
    )
    assert.match(message.text, /^Which one is it\?\n\n\[Did you get it\?\]\(<.+\/meta>\)$/)
  })

  test('a name with underscores is not read as italics', async ({ assert }) => {
    const caption = captionOf('winners', { opening: '_Bob_ won', italian: 'Ha vinto' })
    const [message] = messagesOf([post('winners', caption, [NUMBER, CLOSING])])
    assert.include(message.text, String.raw`\_Bob\_ won`)
  })

  test('a long caption is cut at the end of a line, within what Discord takes', async ({
    assert,
  }) => {
    const lines = Array.from({ length: 100 }, (_, index) => `a_long_name_${index} won something`)
    const [message] = messagesOf([
      post('winners', ['Won', lines.join('\n')].join('\n\n'), [NUMBER]),
    ])
    assert.isAtMost(message.text.length, 2_000)
    const told = message.text.split('\n\n')[1].split('\n')
    assert.equal(told.at(-1), 'And more in the pictures')
    assert.isTrue(told.slice(0, -1).every((line) => line.endsWith('won something')))
  })
})
