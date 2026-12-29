import { test } from '@japa/runner'
import { coversAround, looksLikeAnother } from '#managers/social/covers'
import type { SocialKind, SocialPlace, SocialSlide } from '#constants/social'

const deck = (leader: string) => ({ leader, base: 'Vigilance', aspect: 'Vigilance', art: null })
const alone = (leader: string): SocialSlide => ({
  kind: 'spotlight',
  deck: deck(leader),
  headline: 'Look',
  figures: [],
})
const bars = (leader: string): SocialSlide => ({
  kind: 'bars',
  title: 'Look',
  note: '',
  bars: [{ deck: deck(leader), value: 1, figure: '1%', name: leader, detail: null }],
})

const written = (
  day: string,
  slot: string,
  kind: SocialKind,
  cover: SocialSlide,
  place: SocialPlace = 'feed'
) => ({ day, slot, kind, slides: [cover], place })
const post = (kind: SocialKind, cover: SocialSlide) => ({ kind, slides: [cover] })

test.group('What a post has next to it', () => {
  const mace = written('2026-12-23', 'evening', 'meta', bars('Mace Windu'))

  test('the same face two days later is one time too many, three days later is not', ({
    assert,
  }) => {
    const another = post('matchups', alone('Mace Windu'))
    assert.isTrue(looksLikeAnother(another, coversAround([mace], '2026-12-25', 'midday')))
    assert.isFalse(looksLikeAnother(another, coversAround([mace], '2026-12-26', 'midday')))
  })

  test('two covers made the same way are not put side by side, across midnight either', ({
    assert,
  }) => {
    const next = post('countries', bars('Boba Fett'))
    assert.isTrue(looksLikeAnother(next, coversAround([mace], '2026-12-24', 'midday')))
    assert.isFalse(looksLikeAnother(next, coversAround([mace], '2026-12-24', 'afternoon')))
  })

  test('a day written late sees the ones that follow it', ({ assert }) => {
    const later = written('2026-12-26', 'evening', 'spotlight', alone('Doctor Hemlock'))
    const around = coversAround([later], '2026-12-25', 'evening')
    assert.isTrue(looksLikeAnother(post('spotlight', alone('Boba Fett')), around))
    assert.isTrue(looksLikeAnother(post('cards', alone('Doctor Hemlock')), around))
  })

  test('a story about a deck counts, the story of a champion does not', ({ assert }) => {
    const story = (kind: SocialKind): SocialSlide => ({
      kind: 'story-fact',
      deck: deck('Doctor Hemlock'),
      title: kind,
      value: '1',
      text: '',
      note: '',
    })
    const about = post('cards', alone('Doctor Hemlock'))
    const seen = (kind: SocialKind) =>
      coversAround(
        [written('2026-12-25', 'noon', kind, story(kind), 'story')],
        '2026-12-25',
        'evening'
      )
    assert.isTrue(looksLikeAnother(about, seen('sleeper')))
    assert.isFalse(looksLikeAnother(about, seen('nemesis')))
  })

  test('who won is news, whatever it looks like', ({ assert }) => {
    const around = coversAround([mace], '2026-12-24', 'midday')
    assert.isFalse(looksLikeAnother(post('winners', bars('Mace Windu')), around))
  })
})
