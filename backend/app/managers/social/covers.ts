import type SocialPost from '#models/social_post'
import { daysAfter, faceKey } from '#managers/social/words'
import { FEED_SLOTS, type SocialKind, type SocialSlide } from '#constants/social'
import type { IsoDate } from '#constants/weeks'

/** What whoever scrolls the page sees next to a post that is being written. */
export type Around = {
  /** What the posts of the days around are. */
  kinds: ReadonlySet<SocialKind>
  /** The leaders in front, on the covers of the days closest to it. */
  faces: ReadonlySet<string>
  /** How the covers of the post before and of the one after are made. */
  shapes: ReadonlySet<SocialSlide['kind']>
}

type Written = Pick<SocialPost, 'place' | 'kind' | 'slides' | 'slot'> & { day: IsoDate }

/** For how many days a kind of post, or a face, still looks like the last time it was there. */
export const DAYS_A_KIND_LASTS = 4
const DAYS_A_FACE_LASTS = 2

/** Both ways in time: a day can be written after the ones that follow it. */
export function coversAround(posts: Written[], day: IsoDate, slot: string): Around {
  const kinds = new Set<SocialKind>()
  const faces = new Set<string>()
  const shapes = new Set<SocialSlide['kind']>()
  const isClose = closeTo(day)
  const isNext = nextTo(day, slot)

  for (const post of posts) {
    const isInFeed = post.place === 'feed'
    // A champion, or who beat them, has the face of whatever won: only the deck was a choice.
    if (!isInFeed && !STORIES_OF_A_DECK.includes(post.kind)) continue

    const [cover] = post.slides
    const face = faceOn(cover)
    kinds.add(post.kind)
    if (face !== null && isClose(post.day)) faces.add(face)
    if (isInFeed && isNext(post)) shapes.add(cover.kind)
  }
  return { kinds, faces, shapes }
}

export function looksLikeAnother(
  post: { kind: SocialKind; slides: SocialSlide[] },
  around: Around
): boolean {
  if (NEWS.includes(post.kind)) return false

  const [cover] = post.slides
  const face = faceOn(cover)
  return (
    around.kinds.has(post.kind) ||
    around.shapes.has(cover.kind) ||
    (face !== null && around.faces.has(face))
  )
}

/** The faces of the days around, as subjects: a post about one deck picks another. */
export const withFaces = (told: ReadonlySet<string>, around: Around): ReadonlySet<string> =>
  new Set([...told, ...[...around.faces].map(faceKey)])

/** The leader a cover is about, or the largest of the ones on it. */
function faceOn(cover: SocialSlide): string | null {
  if (cover.kind === 'bars') return cover.bars[0].deck.leader
  if (cover.kind === 'versus') return cover.decks[1].leader
  if (cover.kind === 'story-duel') return cover.decks[0].leader
  if (cover.kind === 'spotlight' || cover.kind === 'story-fact') return cover.deck.leader
  return null
}

function closeTo(day: IsoDate) {
  const from = daysAfter(day, -DAYS_A_FACE_LASTS)
  const to = daysAfter(day, DAYS_A_FACE_LASTS)
  return (other: IsoDate) => other >= from && other <= to
}

/** The hour before and the one after, across midnight too. */
function nextTo(day: IsoDate, slot: string) {
  const hour = hourOf(slot)
  const last = FEED_SLOTS.length - 1
  const before = hour === 0 ? { day: daysAfter(day, -1), hour: last } : { day, hour: hour - 1 }
  const after = hour === last ? { day: daysAfter(day, 1), hour: 0 } : { day, hour: hour + 1 }
  return (post: Written) =>
    [before, after].some((next) => next.day === post.day && next.hour === hourOf(post.slot))
}

const hourOf = (slot: string) => (FEED_SLOTS as readonly string[]).indexOf(slot)

/** What came out of the last tournaments, or happens once: news, whatever it looks like. */
const NEWS: SocialKind[] = [
  'winners',
  'podium',
  'lists',
  'journey',
  'underdogs',
  'preview',
  'room',
  'year',
]
const STORIES_OF_A_DECK: SocialKind[] = ['sleeper', 'duel', 'country']
