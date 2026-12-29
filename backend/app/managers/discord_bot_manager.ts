import MetaManager, { archetypeKey, type DeckMatchup, type DeckScore } from '#managers/meta_manager'
import TournamentManager from '#managers/tournament_manager'
import {
  CHOICE_LIMIT,
  MOST_CHOICES,
  type DiscordInteraction,
  type DiscordOption,
} from '#constants/discord'
import { DEFAULT_FORMAT } from '#constants/tournaments'
import { siteUrl, type SiteLanguage } from '#services/site_url'
import type { ListFilter } from '#constants/list_query'

export type DiscordEmbed = { title: string; url?: string; description: string; color: number }
export type DiscordChoice = { name: string; value: string }

const EMBED_COLOR = 0x14b8a6
const DECKS_LISTED = 10
const MATCHUPS_LISTED = 3
/** Under this many matches a matchup is an anecdote, and naming it best or worst misleads. */
const MATCHES_TO_RANK = 10

/**
 * The site's answers inside Discord: the same scope a first visit opens on - the current
 * set, Premier - and the same figures, each with the page that explains it.
 */
export default class DiscordBotManager {
  private meta = new MetaManager()

  async reply(interaction: DiscordInteraction): Promise<DiscordEmbed> {
    const language = languageOf(interaction)
    const options = interaction.data?.options ?? []
    const { set, filters } = await this.currentScope()
    const scores = await this.meta.getDeckScores(filters)

    if (interaction.data?.name === 'deck') {
      const deck = deckNamed(scores, options[0])
      if (!deck) return unknownDeck(options[0], language)
      return this.deckReply(deck, filters, set, language)
    }
    if (interaction.data?.name === 'matchup') {
      const [deck, opponent] = [deckNamed(scores, options[0]), deckNamed(scores, options[1])]
      if (!deck) return unknownDeck(options[0], language)
      if (!opponent) return unknownDeck(options[1], language)
      return this.matchupReply(deck, opponent, filters, set, language)
    }
    return metaReply(scores, set, language)
  }

  /** The decks whose name holds every word typed so far, the most played first. */
  async suggest(interaction: DiscordInteraction): Promise<DiscordChoice[]> {
    const typed = interaction.data?.options?.find((option) => option.focused)
    const { filters } = await this.currentScope()
    const scores = await this.meta.getDeckScores(filters)
    return decksMatching(scores, String(typed?.value ?? ''))
      .slice(0, MOST_CHOICES)
      .map((deck) => ({ name: clip(deck.label), value: clip(keyOf(deck)) }))
  }

  /** In the order the site writes them, so the two share one computed ranking. */
  private async currentScope(): Promise<{ set: string | null; filters: ListFilter[] }> {
    const { latestSet: set } = await new TournamentManager().facets()
    const filters: ListFilter[] = [{ field: 'format', operator: 'eq', value: DEFAULT_FORMAT }]
    if (set) filters.unshift({ field: 'set', operator: 'eq', value: set })
    return { set, filters }
  }

  private async deckReply(
    deck: DeckScore,
    filters: ListFilter[],
    set: string | null,
    language: SiteLanguage
  ): Promise<DiscordEmbed> {
    const texts = TEXTS[language]
    const percent = percentIn(language)
    const matchups = await this.meta.getDeckMatchups(deck.leader, deck.base, filters)
    const ranked = matchups
      .filter(isRated)
      .filter((matchup) => matchup.matches >= MATCHES_TO_RANK && !isMirror(deck, matchup))
      .sort((a, b) => b.winPercentage - a.winPercentage)
    const best = ranked.filter((matchup) => matchup.winPercentage > 50).slice(0, MATCHUPS_LISTED)
    const worst = ranked
      .filter((matchup) => matchup.winPercentage < 50)
      .reverse()
      .slice(0, MATCHUPS_LISTED)

    const lines = [
      texts.deckRate(percent(deck.winPercentage), deck.totalMatches),
      texts.deckRelevance(percent(deck.metaRelevance), deck.entries),
    ]
    if (best.length > 0) lines.push('', `**${texts.best}**`, ...best.map(matchupLine(language)))
    if (worst.length > 0) lines.push('', `**${texts.worst}**`, ...worst.map(matchupLine(language)))

    return embed(deck.label, deckUrl(deck, language), [...lines, '', texts.scope(set)])
  }

  private async matchupReply(
    deck: DeckScore,
    opponent: DeckScore,
    filters: ListFilter[],
    set: string | null,
    language: SiteLanguage
  ): Promise<DiscordEmbed> {
    const texts = TEXTS[language]
    const percent = percentIn(language)
    const matchups = await this.meta.getDeckMatchups(deck.leader, deck.base, filters)
    const met = matchups.find((matchup) => keyOf(matchup) === keyOf(opponent))
    const title = `${deck.label} — ${opponent.label}`

    if (!met || !isRated(met)) {
      return embed(title, deckUrl(deck, language), [texts.neverMet, '', texts.scope(set)])
    }
    return embed(title, deckUrl(deck, language), [
      texts.record(percent(met.winPercentage), recordOf(met), met.matches),
      texts.estimate(percent(deck.winPercentage), percent(met.expected)),
      '',
      texts.scope(set),
    ])
  }
}

function metaReply(scores: DeckScore[], set: string | null, language: SiteLanguage): DiscordEmbed {
  const texts = TEXTS[language]
  const percent = percentIn(language)
  const lines = scores.slice(0, DECKS_LISTED).map((deck, index) => {
    const figures = texts.deckLine(percent(deck.metaRelevance), percent(deck.winPercentage))
    return `${index + 1}. **[${deck.label}](${deckUrl(deck, language)})**: ${figures}`
  })
  if (lines.length === 0) lines.push(texts.nothingYet)
  return embed(texts.metaTitle, siteUrl('/meta', language), [...lines, '', texts.scope(set)])
}

const unknownDeck = (option: DiscordOption | undefined, language: SiteLanguage) =>
  embed(TEXTS[language].unknownTitle, siteUrl('/meta', language), [
    TEXTS[language].unknownDeck(clip(String(option?.value ?? '').replaceAll('`', "'"))),
  ])

type RatedMatchup = DeckMatchup & { winPercentage: number }
/** Whether a game between the two was ever won: some only ever agreed to a draw. */
const isRated = (matchup: DeckMatchup): matchup is RatedMatchup => matchup.winPercentage !== null

const matchupLine = (language: SiteLanguage) => (matchup: RatedMatchup) =>
  `- ${matchup.label}: ${percentIn(language)(matchup.winPercentage)} (${recordOf(matchup)})`

function embed(title: string, url: string, lines: string[]): DiscordEmbed {
  return { title, url, description: lines.join('\n'), color: EMBED_COLOR }
}

/** A suggestion sends the deck's own key; words typed in a hurry take the likeliest deck. */
function deckNamed(scores: DeckScore[], option: DiscordOption | undefined): DeckScore | undefined {
  const asked = String(option?.value ?? '')
  const chosen = scores.find((deck) => clip(keyOf(deck)) === asked)
  return chosen ?? (asked.trim() === '' ? undefined : decksMatching(scores, asked)[0])
}

function decksMatching(scores: DeckScore[], text: string): DeckScore[] {
  const words = plain(text).split(/\s+/).filter(Boolean)
  return scores
    .filter((deck) => {
      const name = plain(deck.label)
      return words.every((word) => name.includes(word))
    })
    .sort((a, b) => b.entries - a.entries)
}

const keyOf = (deck: { leader: string; base: string }) => archetypeKey(deck.leader, deck.base)
const isMirror = (deck: DeckScore, matchup: DeckMatchup) => keyOf(deck) === keyOf(matchup)

/** Wins, losses and draws; the draws only where there are some. */
const recordOf = ({ wins, losses, draws }: DeckMatchup) =>
  [wins, losses, ...(draws > 0 ? [draws] : [])].join('-')

const clip = (text: string) => text.slice(0, CHOICE_LIMIT)

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** The address the site gives a deck; `slug` in the frontend's archetype.ts is the same rule. */
const slug = (text: string) =>
  plain(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const deckUrl = (deck: { leader: string; base: string }, language: SiteLanguage) =>
  siteUrl(`/meta/${slug(deck.leader)}/${slug(deck.base)}`, language)

const languageOf = (interaction: DiscordInteraction): SiteLanguage =>
  interaction.locale === 'it' ? 'it' : 'en'

const percentIn = (language: SiteLanguage) => (value: number) =>
  `${value.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`

const TEXTS = {
  it: {
    metaTitle: 'I mazzi del momento',
    nothingYet: 'Non c’è ancora nessun torneo.',
    deckLine: (relevance: string, wins: string) => `rilevanza ${relevance}, ${wins} di vittorie`,
    deckRate: (wins: string, matches: number) =>
      `**${wins}** di vittorie su ${matches.toLocaleString('it')} match`,
    deckRelevance: (relevance: string, lists: number) =>
      `**${relevance}** di rilevanza, ${lists.toLocaleString('it')} liste`,
    best: 'I matchup migliori',
    worst: 'I matchup peggiori',
    record: (wins: string, record: string, matches: number) =>
      `**${wins}** di vittorie per il primo mazzo: ${record} su ${matches} match`,
    estimate: (usual: string, rate: string) =>
      `In generale vince il ${usual}: mettendo insieme i due dati, la stima per questo scontro è circa il ${rate}`,
    neverMet: 'Nei tornei registrati non si sono mai incontrati.',
    unknownTitle: 'Mazzo non trovato',
    unknownDeck: (asked: string) =>
      `Nessun mazzo del set attuale corrisponde a \`${asked || '?'}\`. Scegline uno tra i suggerimenti.`,
    scope: (set: string | null) => `-# Tornei Premier${set ? `, ${set}` : ''}`,
  },
  en: {
    metaTitle: 'The decks of the moment',
    nothingYet: 'There are no tournaments yet.',
    deckLine: (relevance: string, wins: string) => `relevance ${relevance}, ${wins} win rate`,
    deckRate: (wins: string, matches: number) =>
      `**${wins}** win rate over ${matches.toLocaleString('en')} matches`,
    deckRelevance: (relevance: string, lists: number) =>
      `**${relevance}** relevance, ${lists.toLocaleString('en')} lists`,
    best: 'Best matchups',
    worst: 'Worst matchups',
    record: (wins: string, record: string, matches: number) =>
      `**${wins}** win rate for the first deck: ${record} over ${matches} matches`,
    estimate: (usual: string, rate: string) =>
      `Overall it wins ${usual}: putting the two together, the estimate for this matchup is about ${rate}`,
    neverMet: 'They have never met in the tournaments on record.',
    unknownTitle: 'Deck not found',
    unknownDeck: (asked: string) =>
      `No deck of the current set matches \`${asked || '?'}\`. Pick one from the suggestions.`,
    scope: (set: string | null) => `-# Premier tournaments${set ? `, ${set}` : ''}`,
  },
}
