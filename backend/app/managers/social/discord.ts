import type SocialPost from '#models/social_post'
import SocialManager, { publicPicturesOf } from '#managers/social_manager'
import SocialChannels from '#managers/social/channels'
import { inTransaction } from '#managers/social/publisher'
import { CUT_SHORT, withoutInvitation } from '#managers/social/words'
import { sendToDiscord, type DiscordMessage, type DiscordPicture } from '#services/discord_webhook'
import { siteUrl } from '#services/site_url'
import type { SocialKind, SocialSlide, StoryChampionSlide } from '#constants/social'

/** One message, and the posts or stories it tells: champions share theirs. */
type Told = DiscordMessage & { posts: SocialPost[] }

export type DiscordRun = { told: number; refused: string[] }

/**
 * Puts on Discord whatever of these is not there yet, in the order it is given. A message that
 * is refused does not stop the others. Does nothing without a channel.
 */
export async function tellDiscord(posts: SocialPost[]): Promise<DiscordRun> {
  const run: DiscordRun = { told: 0, refused: [] }
  const waiting = posts.filter(isForDiscord)
  const webhook = await inTransaction(() => new SocialChannels().webhook())
  if (!webhook) return run

  for (const { posts: told, ...message } of messagesOf(waiting)) {
    try {
      await sendToDiscord(webhook, message)
      await inTransaction(() => new SocialManager().markOnDiscord(told.map((post) => post.id)))
      run.told += told.length
    } catch (error) {
      run.refused.push(error instanceof Error ? error.message : String(error))
    }
  }
  return run
}

/** The story that opens a weekend is the cover of a highlight, which Discord does not have. */
const isForDiscord = (post: SocialPost) =>
  // Undefined, not null, on one written a moment ago.
  !post.discordAt && post.state !== 'skipped' && post.kind !== 'weekend'

/** A message each, but for the champions: fifty of them on a Sunday would bury everything else. */
export function messagesOf(posts: SocialPost[]): Told[] {
  const messages: Told[] = []
  const champions = posts.filter((post) => post.kind === 'champion')
  for (const post of posts) {
    if (post.kind === 'champion') continue
    messages.push(post.place === 'feed' ? feedMessage(post) : storyMessage(post))
  }
  for (let first = 0; first < champions.length; first += CHAMPIONS_IN_A_MESSAGE) {
    messages.push(championsMessage(champions.slice(first, first + CHAMPIONS_IN_A_MESSAGE)))
  }
  return messages
}

/** The caption without what only Instagram needs, and a link in place of the last picture. */
function feedMessage(post: SocialPost): Told {
  const written = withoutInvitation(post.caption)
  const closing = post.slides.find((slide) => slide.kind === 'closing')
  const link = linkTo(post.kind, closing?.title ?? 'More on the site')
  const room = LONGEST_TEXT - link.length - PARAGRAPH.length

  const pictures = picturesOf(post).filter((_, index) => post.slides[index].kind !== 'closing')
  return {
    posts: [post],
    text: [within(plain(written.trim()), room), link].join(PARAGRAPH),
    pictures: post.kind === 'quiz' ? hidingTheAnswer(pictures) : pictures,
  }
}

const storyMessage = (post: SocialPost): Told => ({
  posts: [post],
  text: titleOf(post.slides[0]),
  pictures: picturesOf(post),
})

const championsMessage = (posts: SocialPost[]): Told => ({
  posts,
  text: posts
    .map((post) => post.slides[0] as StoryChampionSlide)
    .map(({ player, feat }) => `**${plain(player)}** ${plain(feat)}`)
    .join('\n'),
  pictures: posts.flatMap(picturesOf),
})

const picturesOf = (post: SocialPost): DiscordPicture[] =>
  publicPicturesOf(post).map((picture) => ({ ...picture, isHidden: false }))

/** On Instagram the answer is a swipe away; here all the pictures are seen at once. */
const hidingTheAnswer = (pictures: DiscordPicture[]): DiscordPicture[] =>
  pictures.map((picture, index) => ({ ...picture, isHidden: index > 0 }))

const titleOf = (slide: SocialSlide) => ('title' in slide ? `**${plain(slide.title)}**` : '')

const linkTo = (kind: SocialKind, title: string) =>
  `[${plain(title)}](<${siteUrl(PAGE_ABOUT[kind] ?? '/meta', 'en')}>)`

/** Players' names are full of underscores, and Discord would read them as italics. */
const plain = (text: string) => text.replaceAll(/([\\*_~`|])/g, '\\$1')

/** Cut at the end of a line. */
function within(text: string, room: number): string {
  if (text.length <= room) return text
  const cut = text.slice(0, room - CUT_SHORT.length - 1)
  return `${cut.slice(0, cut.lastIndexOf('\n'))}\n${CUT_SHORT}`
}

const PARAGRAPH = '\n\n'
/** What Discord takes in a message. */
const LONGEST_TEXT = 2_000
/** As many as the pictures it takes. */
const CHAMPIONS_IN_A_MESSAGE = 10

/** The page that goes on from there. Whatever is not here goes on from the meta. */
const PAGE_ABOUT: Partial<Record<SocialKind, string>> = {
  winners: '/tournaments',
  podium: '/tournaments',
  lists: '/decklists',
  movers: '/meta/trend',
  meta: '/lists/import',
  cards: '/lists/import',
  matchups: '/matchups',
  calendar: '/where',
  journey: '/tournaments',
  preview: '/meta/prepare',
  room: '/tournaments',
  record: '/tournaments',
  roundone: '/tournaments',
  pilots: '/players',
  techs: '/cards',
  budget: '/lists/import',
  bases: '/meta/compare',
  trajectory: '/meta/trend',
  artist: '/cards',
  year: '/tournaments',
}
