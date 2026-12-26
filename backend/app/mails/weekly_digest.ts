import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { FollowedPlayer } from '#managers/following_manager'
import type { Digest, DigestDeck } from '#managers/weekly_digest_manager'
import {
  renderMail,
  renderMailText,
  type MailContent,
  type MailSection,
} from '#mails/templates/layout'
import { siteLanguage, siteUrl, type SiteLanguage } from '#services/site_url'

/**
 * The week, for whoever asked to be told about it.
 *
 * What concerns the reader comes first - their own weekend, who and what they follow -
 * and the format after it, because that part is on the site for everybody.
 */
export default class WeeklyDigest extends BaseMail {
  subject: string

  #content: MailContent

  constructor(
    private user: User,
    digest: Digest,
    private links: { unsubscribe: string; oneClick: string }
  ) {
    super()

    const locale = user.weeklyMailLocale ?? 'en'
    const language = siteLanguage(locale)
    const texts = TEXTS[language]
    const weekend = longDate(digest.weekend, language)

    this.subject = texts.subject(weekend, env.get('MAIL_FROM_NAME', 'metanalysis'))
    this.#content = {
      language,
      heading: texts.heading(weekend),
      paragraphs: [texts.opening(count(digest.entries, language), digest.tournaments)],
      sections: sectionsOf(digest, language),
      action: { label: texts.action, url: siteUrl(`/weekly/${digest.week}`, locale) },
      footer: [texts.why],
      unsubscribe: { label: texts.unsubscribe, url: links.unsubscribe },
    }
  }

  prepare() {
    this.message
      .to(this.user.email)
      .html(renderMail(this.#content))
      .text(renderMailText(this.#content))
      // The button mail programs draw beside the sender; the big ones require it.
      .listUnsubscribe(this.links.oneClick, { oneClick: true })
  }
}

function sectionsOf(digest: Digest, language: SiteLanguage): MailSection[] {
  const texts = TEXTS[language]
  const sections: MailSection[] = [
    { title: texts.mine, rows: digest.me ? [playerRow(digest.me, language)] : [] },
    {
      title: texts.players,
      rows: digest.followedPlayers.map((player) => playerRow(player, language)),
    },
    { title: texts.decks, rows: digest.followedDecks.map((deck) => deckRow(deck, language)) },
    { title: texts.mostPlayed, rows: digest.mostPlayed.map((deck) => deckRow(deck, language)) },
    {
      title: texts.winners,
      rows: digest.winners.map((event) => ({
        name: event.playerName,
        detail: [
          deckPlayed(event, language),
          `${event.type}, ${event.country} (${texts.field(event.players)})`,
        ].join(' · '),
      })),
    },
  ]
  return sections.filter((section) => section.rows.length > 0)
}

function playerRow(player: FollowedPlayer, language: SiteLanguage) {
  const texts = TEXTS[language]
  const event = player.lastEvent
  const facts = [texts.record(player.wins, player.losses, player.draws)]
  if (event?.placement) facts.push(texts.place(event.placement, event.players))
  if (event) facts.push(deckPlayed(event, language), `${event.type}, ${event.country}`)
  return { name: player.name, detail: facts.join(' · ') }
}

function deckRow(deck: DigestDeck, language: SiteLanguage) {
  const texts = TEXTS[language]
  const share = texts.share(percent(deck.metaPercentage, language))
  const moved = deck.metaDelta === null ? texts.newcomer : signed(deck.metaDelta, language)
  const wins = texts.wins(percent(deck.winPercentage, language))
  return { name: deckName(deck), detail: `${share} (${moved}), ${wins}` }
}

type Deck = { leader: string; base: string }

const deckName = ({ leader, base }: Deck) => `${leader} · ${base}`

/** The import writes `Unknown` for a list the organizer never published. */
const deckPlayed = (deck: Deck, language: SiteLanguage) =>
  deck.leader === 'Unknown' ? TEXTS[language].unpublished : deckName(deck)

const count = (value: number, language: SiteLanguage) =>
  new Intl.NumberFormat(language).format(value)

const percent = (value: number, language: SiteLanguage) =>
  `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value)}%`

const signed = (value: number, language: SiteLanguage) =>
  new Intl.NumberFormat(language, { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(
    value
  )

const longDate = (day: string, language: SiteLanguage) =>
  new Intl.DateTimeFormat(language === 'it' ? 'it' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`))

type Texts = {
  subject: (weekend: string, appName: string) => string
  heading: (weekend: string) => string
  opening: (entries: string, tournaments: number) => string
  mine: string
  players: string
  decks: string
  mostPlayed: string
  winners: string
  record: (wins: number, losses: number, draws: number) => string
  place: (placement: number, players: number) => string
  field: (players: number) => string
  share: (share: string) => string
  wins: (rate: string) => string
  newcomer: string
  unpublished: string
  action: string
  why: string
  unsubscribe: string
}

const TEXTS: Record<SiteLanguage, Texts> = {
  it: {
    subject: (weekend, appName) => `Il weekend del ${weekend} su ${appName}`,
    heading: (weekend) => `Il weekend del ${weekend}`,
    opening: (entries, tournaments) =>
      tournaments === 1
        ? `Un torneo Premier e ${entries} mazzi. Ecco cosa si è mosso.`
        : `${tournaments} tornei Premier e ${entries} mazzi. Ecco cosa si è mosso.`,
    mine: 'Il tuo weekend',
    players: 'I giocatori che segui',
    decks: 'I mazzi che segui',
    mostPlayed: 'I più giocati',
    winners: 'Chi ha vinto i tornei più grandi',
    record: (wins, losses, draws) =>
      draws > 0 ? `${wins}-${losses}-${draws} nei match` : `${wins}-${losses} nei match`,
    place: (placement, players) => `${placement}° su ${players}`,
    field: (players) => `${players} giocatori`,
    share: (share) => `${share} dei mazzi`,
    wins: (rate) => `vince il ${rate} dei match`,
    newcomer: 'non c’era la settimana prima',
    unpublished: 'mazzo non pubblicato',
    action: 'Apri il report della settimana',
    why: 'Ricevi questa mail perché l’hai chiesta dalla pagina «Quello che segui». Arriva il lunedì, solo se nel weekend si è giocato.',
    unsubscribe: 'Non mandarmela più',
  },
  en: {
    subject: (weekend, appName) => `The weekend of ${weekend} on ${appName}`,
    heading: (weekend) => `The weekend of ${weekend}`,
    opening: (entries, tournaments) =>
      tournaments === 1
        ? `One Premier event and ${entries} decks. Here is what moved.`
        : `${tournaments} Premier events and ${entries} decks. Here is what moved.`,
    mine: 'Your weekend',
    players: 'Players you follow',
    decks: 'Decks you follow',
    mostPlayed: 'Most played',
    winners: 'Who won the biggest events',
    record: (wins, losses, draws) =>
      draws > 0 ? `${wins}-${losses}-${draws} in matches` : `${wins}-${losses} in matches`,
    place: (placement, players) => `#${placement} of ${players}`,
    field: (players) => `${players} players`,
    share: (share) => `${share} of the decks`,
    wins: (rate) => `wins ${rate} of its matches`,
    newcomer: 'absent the week before',
    unpublished: 'deck not published',
    action: 'Open the week’s report',
    why: 'You get this mail because you asked for it on the “Following” page. It comes on Mondays, only when there was something played.',
    unsubscribe: 'Stop sending it to me',
  },
}
