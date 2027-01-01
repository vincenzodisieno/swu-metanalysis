import { type Page } from 'playwright'
import { setTimeout as wait } from 'node:timers/promises'
import { DateTime } from 'luxon'
import {
  BASE_LIMIT,
  isUnnamedDeck,
  LEADER_LIMIT,
  looksLikeCardName,
  type CardData,
  type DecklistData,
  type DeckState,
} from '#constants/matches'
import type { Format, LeaderboardEntry } from '#constants/tournaments'
import type { NamedRow } from '#managers/player_renames'

export type TournamentData = {
  organizer?: MeleeOrganizer | null
  type?: string
  players?: number
  set?: string
  date?: string
  location?: string
  country?: string
  structure?: string
  meleeLink?: string
  format: Format
  /** Every round closed on melee; until then the standings are a round in progress. */
  finished?: boolean
}

export type PlayerData = {
  name: string
  leader: string
  base: string
  decklistUrl?: string | null
  decklistData?: DecklistData | null
}

export type MatchData = {
  player1: PlayerData
  player2: PlayerData
  winner: string
  score: number[]
}

export type RoundData = {
  roundName: string
  matches: MatchData[]
}

export type ScrapedTournamentData = {
  tournament: TournamentData
  rounds: RoundData[]
  leaderboard: LeaderboardEntry[]
}

export type ScrapeFailure = {
  /** The event's URL, or the day itself when the day's listing is what failed. */
  link: string
  phase: 'search' | 'metadata' | 'scrape' | 'persist'
  reason: string
}

export type ScrapePagesResult = {
  tournaments: TournamentData[]
  failed: ScrapeFailure[]
}

export type ScrapeResult = {
  allTournamentData: ScrapedTournamentData[]
  failed: ScrapeFailure[]
}

export type ScrapePageProgress = (done: number, total: number) => void

export type AnnouncedRow = {
  date: string
  name: string
  format: string
  city: string
  country: string
  players: number | null
  meleeLink: string | null
  infoUrl: string | null
}

export type ScrapeContentProgress = (event: {
  done: number
  total: number
  message: string
}) => void

export type ScrapeTournamentHandler = (data: ScrapedTournamentData) => Promise<void>

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

const TOURNAMENTS_URL = 'https://www.swu-competitivehub.com/tournaments-results'
export const UPCOMING_URL = 'https://www.swu-competitivehub.com/upcoming-events/'

/*
 * competitivehub's class names are build hashes that change on every deploy, so
 * these selectors use only kept ids, roles and table structure. When a redesign broke
 * the old ones the import reported success over zero rows, hence `settled` throws.
 */
const TOURNAMENT_ROWS = 'table tbody tr'
const TOURNAMENT_SEARCH = 'input[type="search"]'
const TOURNAMENT_RANGE = '#range'
/** The select's value for "All"; it opens on "3" (months). */
const TOURNAMENT_RANGE_ALL = '0'
/** The page-size select carries no id. */
const TOURNAMENT_PAGE_SIZE = 'select:not(#range)'
/** On the calendar the other selects are filters with ids. */
const TOURNAMENT_PAGE_SIZE_ANY = 'select:not([id])'
const TOURNAMENT_PAGE_SIZE_MAX = '100'
const TOURNAMENT_NEXT = 'button:has-text("Next"), a:has-text("Next")'
const REDRAW_TIMEOUT = 15000

/** The hub's search matches the date as printed (`2026/10/11`); ISO matches nothing. */
const hubDate = (date: DateTime): string => date.toFormat('yyyy/MM/dd')

const isoDay = (value: string): string | null => {
  const match = /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(value.trim())
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null
}

/**
 * `location` starts with a shop name, so "Eternal Games" or a UK "... Limited"
 * must not be read as a format.
 */
const TRADE_NAME_WORDS = /^(?:games?|gaming|store|shop|cards?|comics?|hobby|tcg|toys?)\b/i

function locationNamesFlight(location: string, flight: 'Limited' | 'Eternal'): boolean {
  const match = new RegExp(String.raw`\b${flight}\b\s*(\S*)`, 'i').exec(location)
  if (!match) return false
  // A trailing "Limited"/"Eternal" is a company suffix, never a flight name.
  if (!match[1]) return false
  return !TRADE_NAME_WORDS.test(match[1])
}

/**
 * A first guess from the level suffix ("Planetary Qualifier Eternal"), overridden by
 * parseMeleeFormat; events without a usable melee link keep it. The suffix is often
 * missing: an Open beside a Qualifier plays a different format and carries none.
 */
function deriveFormat(rawType: string, location: string): Format {
  if (rawType.endsWith('Limited')) return 'Limited'
  if (rawType.endsWith('Eternal')) return 'Eternal'
  if (locationNamesFlight(location, 'Limited')) return 'Limited'
  if (locationNamesFlight(location, 'Eternal')) return 'Eternal'
  return 'Premier'
}

/**
 * melee's headline `Format:` list can name several. A constructed format wins, since
 * archetypes come from constructed rounds ("Draft, Premier, Draft2" is Premier).
 * Undefined for anything unknown ("FreeForm"), so the caller keeps the hub's guess.
 */
export function parseMeleeFormat(html: string): Format | undefined {
  const headline = /id="tournament-headline-registration"([\s\S]*?)<\/p>/.exec(html)?.[1]
  if (!headline) return undefined

  const listed = /Format:\s*([^|<]+)/.exec(headline.replace(/<[^>]+>/g, ' '))?.[1]
  if (!listed) return undefined

  const names = listed.split(',').map((name) => name.trim().toLowerCase())

  if (names.includes('eternal')) return 'Eternal'
  if (names.includes('premier')) return 'Premier'

  // Sealed and draft share one bucket; a second draft arrives as `draft2`.
  if (names.some((name) => name === 'sealed' || name === 'limited' || name.startsWith('draft'))) {
    return 'Limited'
  }
  return undefined
}

export type MeleeOrganizer = {
  meleeId: number
  name: string
  email?: string
  links: string[]
}

export type MeleeRound = { id: string; name: string; completed: boolean | null }

/**
 * Only the standings selector carries `data-is-completed` (pairings have
 * `data-is-started`); `completed` is null where no selector carries it.
 */
export function parseMeleeRounds(html: string): MeleeRound[] {
  const rounds: MeleeRound[] = []
  for (const tag of html.match(/<[^>]*\bround-selector\b[^>]*>/g) ?? []) {
    const id = tag.match(/data-id="([^"]+)"/)?.[1]
    const name = tag.match(/data-name="([^"]+)"/)?.[1]
    if (!id || !name) continue
    const flag = tag.match(/data-is-completed="([^"]+)"/)?.[1]
    const completed = flag === undefined ? null : flag.toLowerCase() === 'true'
    const known = rounds.find((round) => round.id === id)
    if (!known) rounds.push({ id, name, completed })
    else if (known.completed === null) known.completed = completed
  }
  return rounds
}

export function parseMeleeOrganizerId(html: string): number | undefined {
  const id = /\/Hub\/Organization\/(\d+)/.exec(html)?.[1]
  return id ? Number(id) : undefined
}

/**
 * The page ships its mustache template beside the rendered values, so `{{...}}`
 * matches are skipped. Links come only from the socials block: the whole page
 * also links Google's font CDN.
 */
export function parseMeleeOrganizer(html: string, meleeId: number): MeleeOrganizer {
  const name = /<title>([^<]*)<\/title>/
    .exec(html)?.[1]
    ?.replace(/\s*\|\s*Melee\s*$/, '')
    .trim()

  const email = [...html.matchAll(/mailto:([^"'<>\s]+)/g)]
    .map((match) => match[1])
    .find((address) => !address.includes('{{'))

  const socials = /id="org-socials"([\s\S]*?)<\/div>/.exec(html)?.[1] ?? ''
  const links = [
    ...new Set(
      [...socials.matchAll(/href="(https?:\/\/[^"]+)"/g)]
        .map((match) => match[1])
        .filter((url) => !url.includes('{{'))
    ),
  ]

  return {
    meleeId,
    name: name && name !== '' ? name : `Organization ${meleeId}`,
    email,
    links,
  }
}

export default class ScraperManager {
  private page?: Page
  private readonly pace: number
  private lastRequestAt = 0
  /** A day often holds several flights of the same organizer. */
  private organizationTournaments = new Map<string, MeleeOrgTournamentRow[]>()

  /**
   * Only the competitivehub methods need a browser; melee is plain HTTP, so
   * following a known event needs no Chromium. `pace` is the least time between two
   * requests for a table or a tournament, for who asks melee many of them in a row.
   */
  constructor(page?: Page, pace = 0) {
    this.page = page
    this.pace = pace
  }

  private get browser(): Page {
    if (!this.page) {
      throw new Error('This scrape needs a browser page; construct ScraperManager with one')
    }
    return this.page
  }

  public async getTournamentsByDate(date: DateTime): Promise<string[]> {
    const page = this.browser
    const wanted = date.isValid ? hubDate(date) : null
    if (!wanted) {
      // Playwright's own error on a null value would not point at the payload.
      throw new Error(`Cannot scrape an invalid date: ${date.invalidReason ?? date.toString()}`)
    }
    console.log(`Looking for tournaments on: ${wanted}`)

    await this.openTournamentTable()

    // The search box filters the whole archive at once, instead of paging back to the day.
    await page.fill(TOURNAMENT_SEARCH, wanted)
    await this.settled(wanted)

    const urls: string[] = []

    while (true) {
      for (const row of await page.locator(TOURNAMENT_ROWS).all()) {
        const cells = await row.locator('td').allTextContents()
        // The search matches the whole row, so an event named after a date would match.
        if ((cells[0] ?? '').trim() !== wanted) continue

        const href = await row.locator('a[href^="/event/"]').first().getAttribute('href')
        if (href) urls.push(new URL(href, TOURNAMENTS_URL).toString())
      }

      const next = page.locator(TOURNAMENT_NEXT).first()
      if ((await next.count()) === 0 || (await next.isDisabled().catch(() => true))) break

      const before = await page.locator(TOURNAMENT_ROWS).allTextContents()
      await next.click()
      await this.settled(wanted, before.join('\n'))
    }

    console.log(`Scraping complete. Found ${urls.length} tournaments.`)
    return urls
  }

  /**
   * Done once every row carries `wanted`, or the table shows its "no results" row,
   * recognised by shape (one cell) because its wording is localised. Throws on timeout
   * so a broken scrape is never a silent zero. On production the redraw is slow enough
   * to read the previous state mid-way: hence every row, and different from `before`.
   */
  private async settled(wanted: string, before?: string): Promise<void> {
    const page = this.browser

    // Polled via locators, not `waitForFunction`: the backend compiles without the DOM lib.
    const deadline = Date.now() + REDRAW_TIMEOUT

    while (Date.now() < deadline) {
      const rows = await page.locator(TOURNAMENT_ROWS).allTextContents()
      if (rows.length > 0 && rows.join('\n') !== before) {
        if (await this.showingNothing()) return
        if (rows.every((row) => row.includes(wanted))) return
      }
      await page.waitForTimeout(150)
    }

    const showing = await page.locator(TOURNAMENT_ROWS).count()
    throw new Error(
      `The results table never settled on ${wanted} (${showing} rows on screen). ` +
        'competitivehub may have changed its markup again.'
    )
  }

  private async showingNothing(): Promise<boolean> {
    const rows = this.browser.locator(TOURNAMENT_ROWS)
    return (await rows.count()) === 1 && (await rows.first().locator('td').count()) <= 1
  }

  /** Waits for the unfiltered archive, so the next search never starts from a placeholder. */
  private async showingArchive(): Promise<void> {
    const page = this.browser
    const deadline = Date.now() + REDRAW_TIMEOUT

    while (Date.now() < deadline) {
      if ((await page.locator(TOURNAMENT_ROWS).count()) > 0 && !(await this.showingNothing())) {
        return
      }
      await page.waitForTimeout(150)
    }

    throw new Error(
      'The results table stayed empty after the search was cleared. ' +
        'competitivehub may have changed its markup again.'
    )
  }

  /**
   * The page opens on a 3-month range, so older events are not in the DOM until
   * "All" is selected. Idempotent: a range import calls it once per day, and it
   * reloads only if the page moved away.
   */
  private async openTournamentTable(): Promise<void> {
    const page = this.browser

    if (page.url().startsWith(TOURNAMENTS_URL)) {
      await page.fill(TOURNAMENT_SEARCH, '')
      await this.showingArchive()
      return
    }

    await page.goto(TOURNAMENTS_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector(TOURNAMENT_ROWS, { timeout: REDRAW_TIMEOUT })

    try {
      const bannerAcceptButton = page.locator('button[onclick="__npcmp(\'save\')"]')
      await bannerAcceptButton.waitFor({ state: 'visible', timeout: 5000 })
      await bannerAcceptButton.click()
      await page.waitForTimeout(500)
    } catch {
      console.log('No cookie banner found (or it took too long). Moving on.')
    }

    await page.selectOption(TOURNAMENT_RANGE, TOURNAMENT_RANGE_ALL)
    // Fewer pages for a range import on a busy weekend; each page is a render.
    await page
      .selectOption(TOURNAMENT_PAGE_SIZE, TOURNAMENT_PAGE_SIZE_MAX)
      .catch(() => console.log('No page-size select; the default stands.'))
    await page.waitForTimeout(1500)
    await this.showingArchive()
  }

  /**
   * Hand-written claims about the future: copied as published, nothing resolved.
   * The calendar fits one 100-row page; the pager loop is for the day it does not.
   */
  public async getUpcomingEvents(): Promise<AnnouncedRow[]> {
    const page = this.browser

    await page.goto(UPCOMING_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector(TOURNAMENT_ROWS, { timeout: REDRAW_TIMEOUT })

    await page
      .selectOption(TOURNAMENT_PAGE_SIZE_ANY, TOURNAMENT_PAGE_SIZE_MAX)
      .catch(() => console.log('No page-size select; the default stands.'))
    await page.waitForTimeout(1000)

    const rows: AnnouncedRow[] = []

    while (true) {
      // Locators, not `page.evaluate`: the backend compiles without the DOM lib.
      for (const row of await page.locator(TOURNAMENT_ROWS).all()) {
        const cells = row.locator('td')
        const text = async (index: number) => ((await cells.nth(index).textContent()) ?? '').trim()

        // `.all()`, not `.first().getAttribute()`: most cells are empty, and an empty
        // locator waits out its full timeout where `.all()` resolves immediately.
        const attribute = async (index: number, selector: string, name: string) => {
          const [found] = await cells.nth(index).locator(selector).all()
          return found ? await found.getAttribute(name) : null
        }

        const day = isoDay(await text(0))
        const name = await text(1)
        // A footer row, or the placeholder drawn when nothing matches.
        if (!day || name === '') continue

        // The cell has both a flag and text; the flag's alt is the reliable country.
        const flagged = await attribute(4, 'img', 'alt')
        const players = Number(await text(6))

        rows.push({
          date: day,
          name,
          format: (await text(2)) || 'Premier',
          city: await text(3),
          country: flagged ?? (await text(4)),
          players: Number.isFinite(players) && players > 0 ? players : null,
          meleeLink: await attribute(8, 'a[href*="melee.gg"]', 'href'),
          infoUrl: await attribute(8, 'a:not([href*="melee.gg"])', 'href'),
        })
      }

      const next = page.locator(TOURNAMENT_NEXT).first()
      if ((await next.count()) === 0 || (await next.isDisabled().catch(() => true))) break

      await next.click()
      await page.waitForTimeout(1200)
    }

    console.log(`Found ${rows.length} announced events.`)
    return rows
  }

  public async scrapeTournamentPages(
    urls: string[],
    onProgress?: ScrapePageProgress
  ): Promise<ScrapePagesResult> {
    const page = this.browser

    const tournaments: TournamentData[] = []
    const failed: ScrapeFailure[] = []

    for (const [index, targetUrl] of urls.entries()) {
      try {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await page.waitForTimeout(3000)

        // By label, not class: class names are build hashes that change every deploy.
        const field = async (label: string): Promise<string> => {
          const [found] = await page.locator(`dl div:has(> dt:text-is("${label}")) dd`).all()
          return found ? ((await found.textContent()) ?? '').trim() : ''
        }

        // "Special Tournament·39 players·Set HMW"
        const typeText = await field('Type')
        const typeLine = typeText.split('·').map((part) => part.trim())
        const type = typeLine[0] ?? ''
        const playersText = typeLine.find((part) => /\d+\s+players/i.test(part)) ?? ''
        const set = (typeLine.find((part) => /^set\s/i.test(part)) ?? '').replace(/^set\s+/i, '')

        const date = isoDay(await field('Date'))

        // "Spell Bounds Games·London, England·View on Melee": the last part is a link label.
        const locationText = await field('Location')
        const locationParts = locationText
          .split('·')
          .map((part) => part.trim())
          .filter((part) => part !== '' && !/^view on melee$/i.test(part))
        const location = locationParts.join(', ')

        const structure = await field('Structure')

        const meleeLink = await page
          .locator('a[href*="melee.gg/Tournament/View"]')
          .first()
          .getAttribute('href')
          .catch(() => null)

        const rawType = type.trim()
        const format = deriveFormat(rawType, location)
        const cleanType = rawType.replace(/\s+(Limited|Eternal)$/i, '').trim()
        const players = playersText ? Number.parseInt(playersText, 10) : undefined

        tournaments.push({
          type: cleanType,
          players: players,
          set: set.trim() || undefined,
          date: date ?? undefined,
          location: location,
          country: location?.split(',').pop()?.trim(),
          structure: structure,
          // Resolved here rather than at scrape time because meleeLink is the
          // key import() upserts on, and what retryLinks/targetMeleeLinks match.
          meleeLink: meleeLink
            ? await this.resolveOrganizationLink(meleeLink.trim(), date?.trim(), players)
            : undefined,
          format: format,
        })
      } catch (error) {
        console.error(`Failed to read tournament page ${targetUrl}: ${errorMessage(error)}`)
        failed.push({ link: targetUrl, phase: 'metadata', reason: errorMessage(error) })
      }

      onProgress?.(index + 1, urls.length)
    }

    return { tournaments, failed }
  }

  /**
   * The hub sometimes links `/Hub/Organization/<id>` instead of the event, a page with
   * no rounds; the event is found in the organizer's listing by date and size.
   * Unresolvable links come back untouched so saveMeleePageContent reports them.
   */
  private async resolveOrganizationLink(
    link: string,
    date?: string,
    players?: number
  ): Promise<string> {
    const organizerId = ORGANIZATION_LINK.exec(link)?.[1]
    if (!organizerId) return link

    const day = date ? DateTime.fromFormat(date, 'yyyy-MM-dd', { zone: 'utc' }) : null
    if (!day?.isValid) {
      console.error(`Cannot resolve ${link} without a usable date (got ${date ?? 'none'})`)
      return link
    }

    let rows = this.organizationTournaments.get(organizerId)
    if (!rows) {
      try {
        rows = await this.postDataTables<MeleeOrgTournamentRow>(
          `${MELEE_ORIGIN}/Hub/SearchOrganizationTournaments/${organizerId}`,
          ORG_TOURNAMENT_COLUMNS
        )
      } catch (error) {
        console.error(`Failed to list organization ${organizerId}: ${errorMessage(error)}`)
        return link
      }
      this.organizationTournaments.set(organizerId, rows)
    }

    const dayDistance = (row: MeleeOrgTournamentRow) => {
      const start = DateTime.fromISO(row.StartDate ?? '', { zone: 'utc' })
      if (!start.isValid) return Number.POSITIVE_INFINITY
      return Math.abs(start.startOf('day').diff(day, 'days').days)
    }

    // These organizers run Lorcana and Magic on the same weekends, so the game
    // is what separates the candidates before anything else is compared.
    const candidates = rows.filter(
      (row) => row.Game === SWU_GAME && dayDistance(row) <= DATE_TOLERANCE_DAYS
    )
    if (candidates.length === 0) {
      console.error(`No Star Wars: Unlimited event of organization ${organizerId} on ${date}`)
      return link
    }

    // Size before date: an organizer's weekly event can sit a day from a qualifier,
    // and the player count separates them better than a UTC day boundary.
    const rank = (row: MeleeOrgTournamentRow): number[] => [
      players ? Math.abs((row.ParticipatingCount ?? 0) - players) : 0,
      dayDistance(row),
      -(row.ParticipatingCount ?? 0),
    ]
    const best = candidates.sort((a, b) => {
      const [left, right] = [rank(a), rank(b)]
      return left.reduce((order, value, i) => order || value - right[i], 0)
    })[0]

    if (!best.ID) return link

    const resolved = `${MELEE_ORIGIN}/Tournament/View/${best.ID}`
    console.log(`Resolved ${link} to ${resolved} (${best.Name ?? 'unnamed'})`)
    return resolved
  }

  /**
   * melee renders standings, pairings and decklists from DataTables endpoints, which
   * are called directly: no session, just the ajax header and a real user-agent.
   */
  public async saveMeleePageContent(
    data: TournamentData[],
    onProgress?: ScrapeContentProgress,
    onTournament?: ScrapeTournamentHandler
  ): Promise<ScrapeResult> {
    const allTournamentData: ScrapedTournamentData[] = []
    const failed: ScrapeFailure[] = []

    for (const [index, tournament] of data.entries()) {
      const report = (local: number, message: string) =>
        onProgress?.({ done: index + local, total: data.length, message })

      if (!tournament.meleeLink || tournament.meleeLink === 'Unknown') {
        console.error(`Invalid or missing Melee.gg link for tournament:`, tournament)
        failed.push({
          link:
            tournament.meleeLink ||
            `${tournament.type ?? 'tournament'} @ ${tournament.date ?? 'unknown date'}`,
          phase: 'scrape',
          reason: 'missing or invalid Melee.gg link',
        })
        report(1, 'skipped tournament')
        continue
      }

      try {
        const {
          rounds,
          format: meleeFormat,
          organizerId,
        } = await this.fetchTournamentPage(tournament.meleeLink)
        if (rounds.length === 0) throw new Error('no rounds found on the tournament page')

        // No flag counts as over: a markup change must not unfinish the whole archive.
        tournament.finished = rounds.every((round) => round.completed !== false)

        if (organizerId) tournament.organizer = await this.fetchOrganizer(organizerId)

        // melee states the format rather than implying it, so it wins whenever it names one.
        if (meleeFormat && meleeFormat !== tournament.format) {
          console.log(
            `[FORMAT] ${tournament.meleeLink}: ${tournament.format} -> ${meleeFormat} (melee)`
          )
          tournament.format = meleeFormat
        }
        console.log(`[DEBUG] ${tournament.meleeLink}: ${rounds.length} rounds`)

        // From the last round that has standings: melee returns none for a top cut's
        // `Finals`, which lost both the standings and the deck-per-player fallback.
        let standings: MeleeStandingRow[] = []
        let standingsRound = rounds[rounds.length - 1]

        for (let position = rounds.length - 1; position >= 0; position--) {
          standings = await this.fetchStandings(rounds[position].id)
          if (standings.length > 0) {
            standingsRound = rounds[position]
            break
          }
        }

        if (standingsRound !== rounds[rounds.length - 1]) {
          console.log(
            `[STANDINGS] ${tournament.meleeLink}: last round empty, read ${standingsRound.name}`
          )
        }

        const leaderboard: LeaderboardEntry[] = []
        const playerDeckMap = new Map<
          string,
          { leader: string; base: string; url: string | null }
        >()
        const avatarUsernames = new Set<string>()

        for (const row of standings) {
          const player = row.Team?.Players?.[0]
          const name = playerName(row.Team?.Players)
          const deck = decklistOf(row.Decklists)
          playerDeckMap.set(name, deck)
          if (player?.Username && Number(player.ProfileImageVersion ?? 0) > 0) {
            avatarUsernames.add(player.Username)
          }
          leaderboard.push({
            rank: Number(row.Rank ?? 0),
            playerName: name,
            username: player?.Username ?? null,
            leader: deck.leader,
            base: deck.base,
            decklistUrl: deck.url,
          })
        }

        // Some events publish lists only in the player's detail (melee's Free-form
        // hover), not in the standings column; asked only for players left without one.
        const missing = new Map<number, number>()
        for (const [standingIndex, row] of standings.entries()) {
          const id = row.Team?.Players?.[0]?.ID
          if (id && !leaderboard[standingIndex].decklistUrl) missing.set(id, standingIndex)
        }
        const recovered = await this.fetchPlayerDecklists([...missing.keys()])
        for (const [id, deck] of Object.entries(recovered)) {
          const standingIndex = missing.get(Number(id))
          if (standingIndex === undefined) continue
          const entry = leaderboard[standingIndex]
          Object.assign(entry, { leader: deck.leader, base: deck.base, decklistUrl: deck.url })
          playerDeckMap.set(entry.playerName, deck)
        }

        const avatars = await this.fetchProfileImages([...avatarUsernames])
        for (const [standingIndex, row] of standings.entries()) {
          const username = row.Team?.Players?.[0]?.Username
          if (username) leaderboard[standingIndex].profileImageUrl = avatars[username] ?? null
        }

        console.log(`[DEBUG] Extracted ${playerDeckMap.size} player decklists from standings.`)
        report(STANDINGS_WEIGHT, 'scraped standings')

        const currentTournamentRounds: RoundData[] = []
        for (const [roundIndex, round] of rounds.entries()) {
          const rows = await this.fetchRoundMatches(round.id)
          currentTournamentRounds.push({
            roundName: round.name,
            matches: rows.map((row) => toMatchData(row, playerDeckMap)),
          })
          report(
            STANDINGS_WEIGHT + ROUNDS_WEIGHT * ((roundIndex + 1) / rounds.length),
            `round ${roundIndex + 1}/${rounds.length}`
          )
        }

        const uniqueDeckUrls = Array.from(
          new Set(
            [
              ...Array.from(playerDeckMap.values()).map((d) => d.url),
              ...currentTournamentRounds.flatMap((round) =>
                round.matches.flatMap((match) => [
                  match.player1.decklistUrl,
                  match.player2.decklistUrl,
                ])
              ),
            ].filter((url): url is string => !!url)
          )
        )

        console.log(`[DEBUG] Found ${uniqueDeckUrls.length} unique decklists to fetch.`)

        const scrapedDecklists = await this.fetchDecklists(uniqueDeckUrls, (done, total) =>
          report(
            STANDINGS_WEIGHT + ROUNDS_WEIGHT + DECKLISTS_WEIGHT * (total > 0 ? done / total : 1),
            `decklist ${done}/${total}`
          )
        )

        // Standings too: some organizers publish lists there and not in the pairings.
        for (const entry of leaderboard) {
          entry.decklistData = entry.decklistUrl
            ? (scrapedDecklists[entry.decklistUrl] ?? null)
            : null
        }

        for (const round of currentTournamentRounds) {
          for (const match of round.matches) {
            match.player1.decklistData =
              match.player1.decklistUrl && scrapedDecklists[match.player1.decklistUrl]
                ? scrapedDecklists[match.player1.decklistUrl]
                : null
            match.player2.decklistData =
              match.player2.decklistUrl && scrapedDecklists[match.player2.decklistUrl]
                ? scrapedDecklists[match.player2.decklistUrl]
                : null
          }
        }

        const scraped: ScrapedTournamentData = {
          tournament: tournament,
          leaderboard,
          rounds: currentTournamentRounds,
        }

        // Handed over rather than collected: holding many full tournaments at once
        // exhausted V8's heap and aborted the run.
        if (onTournament) await onTournament(scraped)
        else allTournamentData.push(scraped)
      } catch (error) {
        console.error(`Error scraping tournament ${tournament.meleeLink}:`, errorMessage(error))
        failed.push({
          link: tournament.meleeLink ?? 'unknown',
          phase: 'scrape',
          reason: errorMessage(error),
        })
      }

      report(1, 'tournament complete')
    }

    return {
      failed,
      allTournamentData,
    }
  }

  /**
   * Who played a tournament, under the names they have today: melee writes a new name on
   * the old tournaments too. A top cut's rounds have no standings, so they are asked last.
   */
  public async standingsNow(meleeLink: string): Promise<NamedRow[]> {
    const { rounds } = await this.fetchTournamentPage(meleeLink)
    const latestFirst = [...rounds].reverse()
    const isCut = (round: MeleeRound) => /final/i.test(round.name)
    const toAsk = [
      ...latestFirst.filter((round) => !isCut(round)),
      ...latestFirst.filter((round) => isCut(round)),
    ]

    for (const round of toAsk) {
      const standings = await this.fetchStandings(round.id)
      if (standings.length > 0) return standings.map(toNamedRow)
    }
    return []
  }

  /** The number of every tournament an account played, whatever its name was then. */
  public async eventsOf(username: string): Promise<Set<number>> {
    const results = await this.postDataTables<MeleeResultRow>(
      `${MELEE_ORIGIN}/Profile/GetResults/${encodeURIComponent(username)}`,
      RESULT_COLUMNS
    )
    return new Set(results.map((row) => Number(row.TournamentId)))
  }

  private async keepPace(): Promise<void> {
    const since = Date.now() - this.lastRequestAt
    if (since < this.pace) await wait(this.pace - since)
    this.lastRequestAt = Date.now()
  }

  /** One GET: the server-rendered page holds the round ids, the format and the organizer. */
  private async fetchTournamentPage(
    tournamentUrl: string
  ): Promise<{ rounds: MeleeRound[]; format?: Format; organizerId?: number }> {
    await this.keepPace()
    const response = await fetch(tournamentUrl, {
      headers: { 'user-agent': MELEE_USER_AGENT, 'accept-language': 'en-US' },
      signal: AbortSignal.timeout(MELEE_TIMEOUT_MS),
    })
    if (!response.ok)
      throw await released(response, `tournament page returned HTTP ${response.status}`)

    const html = await response.text()
    return {
      rounds: parseMeleeRounds(html),
      format: parseMeleeFormat(html),
      organizerId: parseMeleeOrganizerId(html),
    }
  }

  /** Cached per scrape, not persisted: the caller decides how stale is too stale. */
  private organizers = new Map<number, MeleeOrganizer | null>()

  public async fetchOrganizer(meleeId: number): Promise<MeleeOrganizer | null> {
    const known = this.organizers.get(meleeId)
    if (known !== undefined) return known

    try {
      const response = await fetch(`${MELEE_ORIGIN}/Hub/Organization/${meleeId}`, {
        headers: { 'user-agent': MELEE_USER_AGENT, 'accept-language': 'en-US' },
        signal: AbortSignal.timeout(MELEE_TIMEOUT_MS),
      })
      if (!response.ok) throw await released(response, `HTTP ${response.status}`)

      const organizer = parseMeleeOrganizer(await response.text(), meleeId)
      this.organizers.set(meleeId, organizer)
      return organizer
    } catch (error) {
      // An unreadable organizer must not fail the tournament.
      console.error(`Failed to read organization ${meleeId}: ${errorMessage(error)}`)
      this.organizers.set(meleeId, null)
      return null
    }
  }

  private async fetchRoundMatches(roundId: string): Promise<MeleeMatchRow[]> {
    return this.postDataTables<MeleeMatchRow>(
      `${MELEE_ORIGIN}/Match/GetRoundMatches/${roundId}`,
      MATCH_COLUMNS
    )
  }

  private async fetchStandings(roundId: string): Promise<MeleeStandingRow[]> {
    return this.postDataTables<MeleeStandingRow>(
      `${MELEE_ORIGIN}/Standing/GetRoundStandings`,
      STANDING_COLUMNS,
      { roundId }
    )
  }

  /**
   * DataTables handlers reject a request that does not describe every column, and
   * answer HTML without the ajax header. Pages until recordsTotal is covered.
   */
  private async postDataTables<T>(
    url: string,
    columns: DataTablesColumn[],
    extra: Record<string, string> = {}
  ): Promise<T[]> {
    const rows: T[] = []
    let start = 0
    let draw = 1

    for (;;) {
      const body = new URLSearchParams({ draw: String(draw), ...extra })
      columns.forEach((column, i) => {
        body.set(`columns[${i}][data]`, column.name)
        body.set(`columns[${i}][name]`, column.name)
        body.set(`columns[${i}][searchable]`, String(column.searchable))
        body.set(`columns[${i}][orderable]`, String(column.orderable))
        body.set(`columns[${i}][search][value]`, '')
        body.set(`columns[${i}][search][regex]`, 'false')
      })
      body.set('order[0][column]', '0')
      body.set('order[0][dir]', 'asc')
      body.set('start', String(start))
      body.set('length', String(MELEE_PAGE_SIZE))
      body.set('search[value]', '')
      body.set('search[regex]', 'false')

      await this.keepPace()
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'user-agent': MELEE_USER_AGENT,
          'accept-language': 'en-US',
          'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'x-requested-with': 'XMLHttpRequest',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(MELEE_TIMEOUT_MS),
      })
      if (!response.ok) throw await released(response, `${url} returned HTTP ${response.status}`)

      const payload = (await response.json()) as DataTablesResponse<T>
      const page = payload.data ?? []
      rows.push(...page)

      const total = Number(payload.recordsTotal ?? rows.length)
      start += MELEE_PAGE_SIZE
      draw += 1
      if (page.length === 0 || rows.length >= total) return rows
    }
  }

  /**
   * Avatar URLs use a per-user GUID found only in the profile page, so one GET per
   * player; callers skip `ProfileImageVersion` 0. A failure drops only that avatar.
   */
  private async fetchProfileImages(usernames: string[]): Promise<Record<string, string>> {
    const images: Record<string, string> = {}
    const queue = [...usernames]

    const worker = async () => {
      for (;;) {
        const username = queue.shift()
        if (!username) return
        try {
          const response = await fetch(
            `${MELEE_ORIGIN}/Profile/Index/${encodeURIComponent(username)}`,
            {
              headers: { 'user-agent': MELEE_USER_AGENT, 'accept-language': 'en-US' },
              signal: AbortSignal.timeout(MELEE_TIMEOUT_MS),
            }
          )
          if (!response.ok) throw await released(response, `HTTP ${response.status}`)
          const html = await response.text()
          const url = html.match(PROFILE_IMAGE_PATTERN)?.[0]
          if (url) images[username] = url
        } catch (error) {
          console.error(`Failed to read the profile of ${username}: ${errorMessage(error)}`)
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(PROFILE_CONCURRENCY, usernames.length || 1) }, worker)
    )

    console.log(`[DEBUG] Resolved ${Object.keys(images).length}/${usernames.length} avatars.`)
    return images
  }

  /** The player detail's hover panel: on some events the only place a list is published. */
  private async fetchPlayerDecklists(
    playerIds: number[]
  ): Promise<Record<number, { leader: string; base: string; url: string | null }>> {
    const decks: Record<number, { leader: string; base: string; url: string | null }> = {}
    const queue = [...playerIds]

    const worker = async () => {
      for (;;) {
        const id = queue.shift()
        if (id === undefined) return
        try {
          const response = await fetch(`${MELEE_ORIGIN}/Player/GetPlayerDetails?id=${id}`, {
            headers: {
              'user-agent': MELEE_USER_AGENT,
              'accept-language': 'en-US',
              'x-requested-with': 'XMLHttpRequest',
            },
            signal: AbortSignal.timeout(MELEE_TIMEOUT_MS),
          })
          if (!response.ok) throw await released(response, `HTTP ${response.status}`)
          const detail = (await response.json()) as MeleePlayerDetails
          const deck = detail.decklists?.[0]
          if (deck?.id) {
            decks[id] = decklistOf([{ DecklistId: deck.id, DecklistName: deck.name ?? '' }])
          }
        } catch (error) {
          console.error(`Failed to read the details of player ${id}: ${errorMessage(error)}`)
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(PROFILE_CONCURRENCY, playerIds.length || 1) }, worker)
    )

    if (playerIds.length > 0) {
      console.log(
        `[DEBUG] Recovered ${Object.keys(decks).length}/${playerIds.length} lists from player details.`
      )
    }
    return decks
  }

  private fetchDecklists(
    urls: string[],
    onProgress?: (done: number, total: number) => void
  ): Promise<Record<string, DecklistData>> {
    return fetchDecklistPages(urls, onProgress)
  }
}

const STANDINGS_WEIGHT = 0.2
const ROUNDS_WEIGHT = 0.5
const DECKLISTS_WEIGHT = 0.3

const MELEE_ORIGIN = 'https://melee.gg'
const ORGANIZATION_LINK = /\/Hub\/Organization\/(\d+)/i
const SWU_GAME = 'StarWarsUnlimited'
/** The hub's date is the local day, melee's StartDate is UTC; one day either side covers it. */
const DATE_TOLERANCE_DAYS = 1
const MELEE_TIMEOUT_MS = 30_000
const MELEE_PAGE_SIZE = 500
const DECKLIST_CONCURRENCY = 6
const PROFILE_CONCURRENCY = 6

/**
 * undici pins a socket until the body is read or cancelled: throwing on a non-ok
 * response without cancelling drained the pool and wedged the worker mid-import.
 */
async function released(response: Response, message: string): Promise<Error> {
  // Must not mask the HTTP failure if the body was already consumed or errored.
  await response.body?.cancel().catch(() => {})
  return new Error(message)
}
const PROFILE_IMAGE_PATTERN =
  /https:\/\/cdn\.melee\.gg\/userphotos\/userprofiles\/[0-9a-f-]+\.[a-z]+(?:\?v=\d+)?/i
/** melee answers Chromium's default headless user-agent with a 403. */
const MELEE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

type DataTablesColumn = { name: string; searchable: boolean; orderable: boolean }
type DataTablesResponse<T> = { data?: T[] | null; recordsTotal?: number }

const column = (name: string, searchable = false, orderable = false): DataTablesColumn => ({
  name,
  searchable,
  orderable,
})

// Mirrors exactly what melee's own tables send; a shorter list is rejected.
const MATCH_COLUMNS: DataTablesColumn[] = [
  column('TableNumber', true, true),
  column('PodNumber', true, true),
  column('Teams'),
  column('Decklists'),
  column('ResultString'),
]

const ORG_TOURNAMENT_COLUMNS: DataTablesColumn[] = [
  column('StartDate', true, true),
  column('ID', true, true),
  column('Name', true, true),
  column('Game', true, true),
  column('OrganizationName', true, true),
  column('Status', true, true),
  column('ParticipatingCount', true, true),
  column('RegistrationType', true, true),
  column('EntryType', true, true),
  column('EntryFee', true, true),
]

const STANDING_COLUMNS: DataTablesColumn[] = [
  column('Rank', true, true),
  column('Player'),
  column('Decklists'),
  column('MatchRecord'),
  column('GameRecord'),
  column('Points', true, true),
  column('OpponentMatchWinPercentage', false, true),
  column('TeamGameWinPercentage', false, true),
  column('OpponentGameWinPercentage', false, true),
  column('FinalTiebreaker', false, true),
  column('OpponentCount', true, true),
]

const RESULT_COLUMNS: DataTablesColumn[] = [
  column('TournamentStartDate', false, true),
  column('TournamentName', true, true),
  column('Game', false, true),
  column('DecklistId'),
  column('Rank', false, true),
  column('Record'),
  column('Format', false, true),
]

type MeleePlayer = {
  /** The player's registration in this event, which is what GetPlayerDetails takes. */
  ID?: number | null
  DisplayName?: string | null
  Username?: string | null
  /** 0 for a player who never uploaded an avatar. */
  ProfileImageVersion?: number | null
}
type MeleeDecklist = { DecklistId?: string | null; DecklistName?: string | null }
type MeleePlayerDetails = { decklists?: { id?: string | null; name?: string | null }[] | null }
type MeleeCompetitor = {
  Team?: { Players?: MeleePlayer[] | null } | null
  Decklists?: MeleeDecklist[] | null
}
type MeleeMatchRow = {
  Competitors?: MeleeCompetitor[] | null
  ResultString?: string | null
}
type MeleeOrgTournamentRow = {
  ID?: number | null
  Name?: string | null
  /** The stable enum ("StarWarsUnlimited"), not the display GameDescription. */
  Game?: string | null
  StartDate?: string | null
  ParticipatingCount?: number | null
}
type MeleeResultRow = { TournamentId?: number | null }
type MeleeStandingRow = {
  Rank?: number | null
  /** Won, lost and drawn, a bye among the won: `5-2-0`. */
  MatchRecord?: string | null
  Team?: { Players?: MeleePlayer[] | null } | null
  Decklists?: MeleeDecklist[] | null
}

const UNKNOWN_DECK = { leader: 'Unknown', base: 'Unknown', url: null as string | null }

function playerName(players?: MeleePlayer[] | null): string {
  // Shared by standings and pairings, so the name a player is keyed by matches.
  return decodeEntities(players?.[0]?.DisplayName?.trim() ?? '') || 'Unknown'
}

const toNamedRow = (row: MeleeStandingRow): NamedRow => ({
  name: playerName(row.Team?.Players),
  username: row.Team?.Players?.[0]?.Username ?? null,
  rank: row.Rank ?? null,
  record: row.MatchRecord ?? null,
  decklistIds: (row.Decklists ?? []).map((deck) => deck.DecklistId ?? '').filter(Boolean),
})

/** "Leader, Subtitle - Base", split on the last hyphen: leaders can contain one (Obi-Wan). */
export function parseDeckName(input: string): { leader: string; base: string } {
  const raw = decodeEntities(input)
  if (!raw || raw === '-') return { leader: 'Unknown', base: 'Unknown' }
  if (isUnnamedDeck(raw)) return { leader: 'Unknown', base: 'Unknown' }

  const lastDash = raw.lastIndexOf('-')
  const leader = lastDash === -1 ? raw.trim() : raw.slice(0, lastDash).trim()
  const base = lastDash === -1 ? '' : raw.slice(lastDash + 1).trim()

  // If the leader is not a card name, the tail is not a base either, however clean
  // it looks: "47, Exclamation:" was the end of a title listing forty cards.
  if (!looksLikeCardName(leader, LEADER_LIMIT)) return { leader: 'Unknown', base: 'Unknown' }

  return { leader, base: looksLikeCardName(base, BASE_LIMIT) ? base : 'Unknown' }
}

function decklistOf(decklists?: MeleeDecklist[] | null) {
  const entry = decklists?.[0]
  if (!entry) return { ...UNKNOWN_DECK }
  return {
    ...parseDeckName(entry.DecklistName?.trim() ?? ''),
    url: entry.DecklistId ? `${MELEE_ORIGIN}/Decklist/View/${entry.DecklistId}` : null,
  }
}

function toMatchData(
  row: MeleeMatchRow,
  playerDeckMap: Map<string, { leader: string; base: string; url: string | null }>
): MatchData {
  const competitors = row.Competitors ?? []

  const side = (index: number): PlayerData => {
    const competitor = competitors[index]
    if (!competitor) return { name: 'BYE', leader: 'Unknown', base: 'Unknown', decklistUrl: null }
    const name = playerName(competitor.Team?.Players)
    const deck = competitor.Decklists?.length
      ? decklistOf(competitor.Decklists)
      : (playerDeckMap.get(name) ?? UNKNOWN_DECK)
    return { name, leader: deck.leader, base: deck.base, decklistUrl: deck.url }
  }

  const player1 = side(0)
  const player2 = side(1)

  const resultString = row.ResultString?.trim() ?? ''
  let winner = 'Unknown'
  let score = [0, 0, 0]

  if (resultString.includes(' won ')) {
    const [rawWinner, rawScore] = resultString.split(' won ')
    winner = rawWinner.trim()
    const parsed = rawScore.split('-').map(Number)
    score = [parsed[0] || 0, parsed[1] || 0, parsed[2] || 0]
  } else if (resultString.toLowerCase().includes('draw')) {
    winner = 'Draw'
    const match = resultString.match(/(\d+)-(\d+)-(\d+)/)
    score = match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 1]
  }

  return { player1, player2, winner, score }
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&nbsp;': ' ',
}

/**
 * melee escapes accented names as numeric entities (`&#233;`); left encoded, the
 * name matches no printing.
 */
function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&[a-z]+;/gi, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity)
}

/**
 * melee's mark on a list it rejects. Matched on the icon as well as the label, which
 * is English only because we send `accept-language: en-US`.
 */
const NOT_VALID = /fa-exclamation-triangle[\s\S]{0,200}?Not\s+Valid/i

/**
 * melee's own tally ("Deck: 52 cards • Sideboard: 10 cards"), compared with ours to
 * tell whether a list arrived whole.
 */
function declaredCounts(html: string): { main: number; side: number } | null {
  const main = html.match(/Deck:\s*(\d+)\s*cards?/i)
  const side = html.match(/Sideboard:\s*(\d+)\s*cards?/i)
  if (!main) return null
  return { main: Number(main[1]), side: side ? Number(side[1]) : 0 }
}

type DecklistRecords = {
  leader: string | null
  leaderSlug: string | null
  base: string | null
  baseSlug: string | null
  mainDeck: CardData[]
  sideboard: CardData[]
}

const DECKLIST_CATEGORY =
  /<div class="decklist-category-title">([^<]+)<\/div>([\s\S]*?)(?=<div class="decklist-category-title">|<\/section>|$)/g

const DECKLIST_RECORD =
  /<div class="decklist-record">\s*<span class="decklist-record-quantity">(\d+)<\/span>\s*<a class="decklist-record-name" href="\/Card\/View\/([^"?]+)[^"]*">([^<]*)<\/a>/g

/**
 * From the rendered list rather than `<pre id="decklist-text">`: zones come from real
 * category headings, not text a card name could mimic, and each `/Card/View/<slug>`
 * link names the printing (several "Millennium Falcon"s are legal together).
 */
function extractDecklistRecords(html: string): DecklistRecords | null {
  const categories = [...html.matchAll(DECKLIST_CATEGORY)]
  if (categories.length === 0) return null

  const found: DecklistRecords = {
    leader: null,
    leaderSlug: null,
    base: null,
    baseSlug: null,
    mainDeck: [],
    sideboard: [],
  }

  for (const [, title, body] of categories) {
    const heading = decodeEntities(title)
      .replace(/\s*\(\d+\)\s*$/, '')
      .trim()

    for (const [, quantity, slug, label] of body.matchAll(DECKLIST_RECORD)) {
      const name = decodeEntities(label).trim()
      if (!name) continue

      if (heading === 'Leader') {
        found.leader ??= name
        found.leaderSlug ??= slug
      } else if (heading === 'Base') {
        found.base ??= name
        found.baseSlug ??= slug
      } else if (heading === 'Sideboard') {
        found.sideboard.push({ name, quantity: Number(quantity), slug })
      } else {
        // Any other heading is a card type, all main deck; a known-types list would
        // silently drop a new type's cards.
        found.mainDeck.push({ name, quantity: Number(quantity), slug })
      }
    }
  }

  return found
}

const totalCards = (cards: CardData[]) => cards.reduce((sum, card) => sum + card.quantity, 0)

/**
 * Plain HTTP, not a browser: melee server-renders the whole list. A free function so
 * `decklists:reread` can use it outside a scrape. An unreadable page is skipped and
 * counted, never fatal to its tournament.
 */
export async function streamDecklistPages(
  urls: string[],
  onList: (url: string, list: DecklistData) => Promise<void> | void,
  onProgress?: (done: number, total: number) => void
): Promise<{ read: number; failed: number }> {
  const queue = [...urls]
  let done = 0
  let failed = 0

  const worker = async () => {
    for (;;) {
      const url = queue.shift()
      if (!url) return
      try {
        const response = await fetch(url, {
          headers: { 'user-agent': MELEE_USER_AGENT, 'accept-language': 'en-US' },
          signal: AbortSignal.timeout(MELEE_TIMEOUT_MS),
        })
        if (!response.ok) throw await released(response, `HTTP ${response.status}`)
        await onList(url, parseDecklistPage(await response.text()))
      } catch (error) {
        failed += 1
        console.error(`Failed to fetch decklist at ${url}: ${errorMessage(error)}`)
      }
      onProgress?.(++done, urls.length)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(DECKLIST_CONCURRENCY, urls.length || 1) }, worker)
  )

  return { read: done - failed, failed }
}

/**
 * Keeps every list, for one import's worth of events. Never for rereading the whole
 * archive: that many parsed lists do not fit the API container's heap.
 */
export async function fetchDecklistPages(
  urls: string[],
  onProgress?: (done: number, total: number) => void
): Promise<Record<string, DecklistData>> {
  const decklists: Record<string, DecklistData> = {}
  await streamDecklistPages(urls, (url, list) => void (decklists[url] = list), onProgress)
  return decklists
}

/** The rendered list first; the text block only for markup we no longer recognise. */
export function parseDecklistPage(html: string): DecklistData {
  const declared = declaredCounts(html)
  const invalid = NOT_VALID.test(html)
  const records = extractDecklistRecords(html)
  const text = records ? null : extractDecklistText(html)
  const fallback = text === null ? null : parseDecklist(text)

  const leader = records?.leader ?? fallback?.leader ?? 'Unknown'
  const base = records?.base ?? fallback?.base ?? 'Unknown'
  const mainDeck = records?.mainDeck ?? fallback?.mainDeck ?? []
  const sideboard = records?.sideboard ?? fallback?.sideboard ?? []

  // A list melee rejects keeps its leader and base (the names are not false),
  // but its cards do not count.
  const whole =
    declared === null ||
    (totalCards(mainDeck) === declared.main && totalCards(sideboard) === declared.side)

  const state: DeckState = invalid
    ? 'invalid'
    : mainDeck.length === 0
      ? 'absent'
      : whole
        ? 'complete'
        : 'partial'

  return {
    leader,
    base,
    leaderSlug: records?.leaderSlug ?? null,
    baseSlug: records?.baseSlug ?? null,
    mainDeck: state === 'invalid' ? [] : mainDeck,
    sideboard: state === 'invalid' ? [] : sideboard,
    state,
    declared,
  }
}

function extractDecklistText(html: string): string | null {
  const match = html.match(/<pre[^>]*id=["']decklist-text["'][^>]*>([\s\S]*?)<\/pre>/i)
  if (!match) return null
  return decodeEntities(match[1])
}

export function parseDecklist(raw: string): DecklistData {
  let leader = 'Unknown'
  let base = 'Unknown'
  const mainDeck: CardData[] = []
  const sideboard: CardData[] = []
  let currentSection = ''
  let sawMainDeck = false

  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue

    if (['MainDeck', 'Leader', 'Base', 'Sideboard'].includes(trimmed)) {
      currentSection = trimmed
      if (trimmed === 'MainDeck') sawMainDeck = true
      continue
    }

    const match = trimmed.match(/^(\d+)\s+(.+)$/)
    if (!match) continue

    const quantity = Number.parseInt(match[1], 10)
    const name = match[2].trim()

    if (currentSection === 'MainDeck') mainDeck.push({ name, quantity })
    else if (currentSection === 'Sideboard') sideboard.push({ name, quantity })
    else if (currentSection === 'Leader') leader = name
    else if (currentSection === 'Base') base = name
  }

  // No MainDeck heading means a broken registration: every card sits under
  // `Leader` and the last one would win. Treated as no list, i.e. a missing deck.
  if (!sawMainDeck) {
    return { leader: 'Unknown', base: 'Unknown', mainDeck: [], sideboard: [], ...UNREAD }
  }

  return { leader, base, mainDeck, sideboard, state: 'complete', declared: null }
}

/** The text block has no verdict and no tally: only complete or absent. */
const UNREAD = { state: 'absent' as const, declared: null }
