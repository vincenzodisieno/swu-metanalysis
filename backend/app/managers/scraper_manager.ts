import { type Page } from 'playwright'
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

export type TournamentData = {
  /** Whoever ran it, as melee publishes them. Null where the page named none. */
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

/** One announced event, exactly as the listing prints it. */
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

/** Called with each tournament the moment it is complete; see saveMeleePageContent. */
export type ScrapeTournamentHandler = (data: ScrapedTournamentData) => Promise<void>

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

const TOURNAMENTS_URL = 'https://www.swu-competitivehub.com/tournaments-results'
export const UPCOMING_URL = 'https://www.swu-competitivehub.com/upcoming-events/'

/*
 * competitivehub rebuilt its site, and nothing it used to be selected by
 * survived.
 *
 * It was a jQuery DataTable - `#tableTournaments`, `#tableTournaments_filter`,
 * the "Showing 1 to 10 of N entries" line, `#tableTournaments_next` - and it is
 * now a React page whose class names are build hashes
 * (`Table-module__ceAsYa__tableau`). A hash changes on their next deploy, so
 * nothing here may lean on one: every selector below is either an id they chose
 * to keep (`#range`), a role (`input[type="search"]`), or plain table structure.
 *
 * The failure this caused is the one worth remembering: the scrape kept
 * working. Each day's search matched no rows, every import reported success
 * over zero tournaments, and the archive simply stopped growing - silently,
 * for as long as nobody looked at a weekend they had played in. That is why
 * `tournamentRows` now fails loudly where it used to return nothing.
 */
const TOURNAMENT_ROWS = 'table tbody tr'
const TOURNAMENT_SEARCH = 'input[type="search"]'
const TOURNAMENT_RANGE = '#range'
/** The select's value for "All"; it opens on "3" (months). */
const TOURNAMENT_RANGE_ALL = '0'
/** The page-size select, which carries no id. Its largest option is 100. */
const TOURNAMENT_PAGE_SIZE = 'select:not(#range)'
/** The same control on the calendar, where the other selects are filters. */
const TOURNAMENT_PAGE_SIZE_ANY = 'select:not([id])'
const TOURNAMENT_PAGE_SIZE_MAX = '100'
/** The pager's own control, named rather than classed. */
const TOURNAMENT_NEXT = 'button:has-text("Next"), a:has-text("Next")'
const REDRAW_TIMEOUT = 15000

/**
 * How competitivehub writes a day, which is not how everyone else does.
 *
 * Their search box matches the date column as it is printed - `2026/10/11` -
 * and an ISO date typed into it matches nothing at all. One of the two reasons
 * the import went quiet.
 */
const hubDate = (date: DateTime): string => date.toFormat('yyyy/MM/dd')

/** ...and back, for the rows that are read rather than searched for. */
const isoDay = (value: string): string | null => {
  const match = /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(value.trim())
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null
}

/**
 * `location` is `<venue> <city>, <country>`, and the venue slot is a shop name -
 * "Hobby Game Mall Seoul, South Korea". So a store called "Eternal Games" or a
 * UK "... Limited" must not be read as a format; only a flight word that is not
 * part of a trade name counts.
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
 * The format as competitivehub tells it, which is a guess and is overridden by
 * melee later; see parseMeleeFormat.
 *
 * competitivehub encodes the format as a suffix on the event level - "Planetary
 * Qualifier Eternal" - and the suffix is missing on exactly the events that need
 * it most. An "Open" run alongside a Qualifier is *defined* by using a different
 * format from the main event, and it is published with no suffix at all: the
 * 2026-08-16 "Sector Open" in Berlin was an Eternal event that landed here as
 * Premier, because nothing in the row said otherwise and Premier is what is left.
 *
 * This still runs, because it is all there is until the melee page is fetched,
 * and because an event with no usable melee link keeps whatever it produces.
 */
function deriveFormat(rawType: string, location: string): Format {
  if (rawType.endsWith('Limited')) return 'Limited'
  if (rawType.endsWith('Eternal')) return 'Eternal'
  if (locationNamesFlight(location, 'Limited')) return 'Limited'
  if (locationNamesFlight(location, 'Eternal')) return 'Eternal'
  return 'Premier'
}

/**
 * The format as melee states it, which is the only place any of these events say
 * it outright.
 *
 * melee prints it in the headline as `Format: <list>`, and the list can name more
 * than one. A constructed format wins whenever one is present, because that is
 * the part these numbers are about: an archetype is a deck someone built, and the
 * drafted rounds of an event contribute standings but no archetype anyone chose.
 *
 * The 2026 Galactic Championship is the case that settled it - "Draft, Premier,
 * Draft2" - and reading it as Limited filed the year's biggest constructed event
 * away from every other Premier result. An event is Limited only when it names no
 * constructed format at all, which is how a sealed Regional that drafts on day
 * two - "Sealed, Draft" - still reads as Limited.
 *
 * Returns undefined rather than a default when the headline names nothing the app
 * knows - store-level events are published as "FreeForm", which says only that
 * the organizer picked no official format. The caller then keeps what
 * competitivehub guessed, which is better than overwriting a right answer with
 * `Premier` because a page said something unfamiliar.
 */
export function parseMeleeFormat(html: string): Format | undefined {
  const headline = /id="tournament-headline-registration"([\s\S]*?)<\/p>/.exec(html)?.[1]
  if (!headline) return undefined

  const listed = /Format:\s*([^|<]+)/.exec(headline.replace(/<[^>]+>/g, ' '))?.[1]
  if (!listed) return undefined

  const names = listed.split(',').map((name) => name.trim().toLowerCase())

  if (names.includes('eternal')) return 'Eternal'
  if (names.includes('premier')) return 'Premier'

  // Only once no constructed format was named. Sealed and draft are two ways of
  // building a pool on the day, and the app keeps one bucket for both; melee
  // numbers repeated rounds, so a second draft arrives as `draft2`.
  if (names.some((name) => name === 'sealed' || name === 'limited' || name.startsWith('draft'))) {
    return 'Limited'
  }
  return undefined
}

/** What melee publishes about whoever ran the event. */
export type MeleeOrganizer = {
  meleeId: number
  name: string
  email?: string
  /** Their socials block, as published. Named nothing; see the migration. */
  links: string[]
}

export type MeleeRound = { id: string; name: string; completed: boolean | null }

/**
 * The rounds a tournament page lists, in order, and whether each is over.
 *
 * Only the standings selector says whether a round is over; the pairings one
 * lists the same rounds with `data-is-started` instead. `completed` is null
 * where no selector carries the flag at all.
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

/**
 * The organization a tournament page links to.
 *
 * Free: the page is already in hand for the rounds and the format, and the link
 * is in it. Only the organization's own page costs a request, and only the first
 * time one is seen.
 */
export function parseMeleeOrganizerId(html: string): number | undefined {
  const id = /\/Hub\/Organization\/(\d+)/.exec(html)?.[1]
  return id ? Number(id) : undefined
}

/**
 * What an organizer publishes about themselves.
 *
 * Two places, and only two. The address is the one `mailto:` that is not the
 * mustache placeholder beside it - the page ships the template and the rendered
 * values together, so the first match in the document is `{{email}}`. The links
 * come from the socials block and nowhere else: reading them off the whole page
 * stored Google's font CDN as a shop's website.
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
  /** One listing per organizer: a day often holds several flights of the same one. */
  private organizationTournaments = new Map<string, MeleeOrgTournamentRow[]>()

  /**
   * The browser is optional, and only half of this class needs it.
   *
   * competitivehub publishes its calendar through a DataTable that has to be
   * driven - a page, a search box, a redraw - while everything melee answers is
   * plain HTTP. A caller that already knows which event it wants therefore needs
   * no Chromium at all, which is what makes following one tournament cheap
   * enough to repeat every few minutes.
   */
  constructor(page?: Page) {
    this.page = page
  }

  /** The browser, or a failure that says which half of this class was called. */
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
      // Playwright's failure for a null selector value says nothing about where
      // the null came from, and the payload is where it came from.
      throw new Error(`Cannot scrape an invalid date: ${date.invalidReason ?? date.toString()}`)
    }
    console.log(`Looking for tournaments on: ${wanted}`)

    await this.openTournamentTable()

    // The listing's own search box, rather than paging until the date shows up:
    // it filters the whole archive at once, so one day costs one query instead
    // of walking every event more recent than it.
    await page.fill(TOURNAMENT_SEARCH, wanted)
    await this.settled(wanted)

    const urls: string[] = []

    while (true) {
      for (const row of await page.locator(TOURNAMENT_ROWS).all()) {
        const cells = await row.locator('td').allTextContents()
        // The search matches the whole row, so the date column still has to
        // agree - a tournament named after a date would otherwise come along.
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
   * Waits for the table to be showing the day that was asked for.
   *
   * There is no draw counter to watch any more, so the signal is the answer
   * itself: the search is done once the rows carry the day that was asked for,
   * or once the table says it has nothing. A table still showing another day is
   * mid-redraw, and running out of time on one throws rather than returning
   * nothing.
   *
   * That last part is the whole point. The previous version waited on a line
   * that no longer existed, read whatever was on screen, matched nothing, and
   * reported a quiet zero. A scrape that cannot see what it was sent for has to
   * say so.
   *
   * Which makes the empty day the case to get right: most weekdays have no
   * events, and a search that matches nothing leaves one placeholder row. It is
   * told apart from a real one by its shape - a single cell spanning the table,
   * where an event has a cell per column - because its wording is the site's
   * and would have to be guessed in whatever language it is served in.
   *
   * Both answers are judged against what the table showed before, because on
   * the production node the redraw takes long enough to be read mid-way:
   *
   * - The previous day's placeholder looks exactly like this day's, so reading
   *   it as an answer made every Saturday after an empty Friday a quiet zero.
   *   openTournamentTable never hands over a table showing it.
   * - The archive the search starts from already holds yesterday's rows, so
   *   one row carrying the day proves nothing; every row has to. The search
   *   matches whole rows, so an event that only names the day in its title
   *   still contains it, and the caller checks the date column per row.
   *
   * `before` is the page a pager click is leaving, which the new one must not be.
   */
  private async settled(wanted: string, before?: string): Promise<void> {
    const page = this.browser

    /* Polled through locators rather than in a `waitForFunction`: the callback
       of one runs in the browser, and this project compiles without the DOM
       library on purpose. See getUpcomingEvents. */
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
   * Loads the results table once and widens it to the full archive.
   *
   * The page opens on its "3 Months" range, so anything older than that is
   * simply not in the DOM: an import of a past set found zero tournaments per
   * day and reported success. Selecting "All" is what makes the other 1,100
   * events reachable.
   *
   * Kept idempotent because a range import calls this once per day and the
   * table is expensive to rebuild - it reloads only if the page moved away.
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
    /* A hundred rows a page rather than fifty: a day's search fits in one
       either way, but a range import pages through the tail of a busy weekend
       and every page is a render. */
    await page
      .selectOption(TOURNAMENT_PAGE_SIZE, TOURNAMENT_PAGE_SIZE_MAX)
      .catch(() => console.log('No page-size select; the default stands.'))
    await page.waitForTimeout(1500)
    await this.showingArchive()
  }

  /**
   * The events that have been announced, as the hub publishes them.
   *
   * A different table from the results one and a different kind of fact: these
   * are claims about the future, printed by hand by somebody else, and the page
   * says so itself. Nothing is resolved or inferred from them - they are copied
   * and marked with where they came from.
   *
   * Read in one page rather than walked: the select goes to 100 and the whole
   * list is under that, so paging would be four draws to build the same array.
   * The loop is still there for the day it is not.
   */
  public async getUpcomingEvents(): Promise<AnnouncedRow[]> {
    const page = this.browser

    await page.goto(UPCOMING_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector(TOURNAMENT_ROWS, { timeout: REDRAW_TIMEOUT })

    /* The page-size select has no id of its own here either, and the calendar
       is short enough that its largest option holds all of it. */
    await page
      .selectOption(TOURNAMENT_PAGE_SIZE_ANY, TOURNAMENT_PAGE_SIZE_MAX)
      .catch(() => console.log('No page-size select; the default stands.'))
    await page.waitForTimeout(1000)

    const rows: AnnouncedRow[] = []

    while (true) {
      /*
       * Read through locators rather than in one `page.evaluate`: this project
       * compiles without the DOM library, deliberately - nothing else on the
       * server touches a document - and a callback that runs in the browser is
       * the one place where that shows up as a compile error. It costs a handful
       * of protocol round trips per row on a table of eighty, once a day.
       */
      for (const row of await page.locator(TOURNAMENT_ROWS).all()) {
        const cells = row.locator('td')
        const text = async (index: number) => ((await cells.nth(index).textContent()) ?? '').trim()

        /*
         * `.all()` rather than `.first().getAttribute()`: most rows carry no
         * melee link and no flag, and a locator that resolves to nothing waits
         * out its whole timeout before failing - thirty seconds per empty cell,
         * eighty times, is the difference between a job that runs in seconds and
         * one that never finishes. `.all()` resolves immediately, to nothing.
         */
        const attribute = async (index: number, selector: string, name: string) => {
          const [found] = await cells.nth(index).locator(selector).all()
          return found ? await found.getAttribute(name) : null
        }

        const day = isoDay(await text(0))
        const name = await text(1)
        // A footer row, or the placeholder drawn when nothing matches.
        if (!day || name === '') continue

        // The flag is an image and the country is its alt text; on this listing
        // the cell carries both, and the image is the one that is always right.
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

        /*
         * Read off the definition list by its labels - Date, Type, Location,
         * Structure - rather than by class name. The page is built with CSS
         * modules, so every class carries a build hash
         * (`EnteteEvent-module__oyQ7Ga__valeur`) that changes with their next
         * deploy; the labels are the part of it written for a reader, and the
         * part that stays.
         */
        const field = async (label: string): Promise<string> => {
          const [found] = await page.locator(`dl div:has(> dt:text-is("${label}")) dd`).all()
          return found ? ((await found.textContent()) ?? '').trim() : ''
        }

        /* One line holding three facts, separated by the interpunct the page
           draws between them: "Special Tournament·39 players·Set HMW". */
        const typeText = await field('Type')
        const typeLine = typeText.split('·').map((part) => part.trim())
        const type = typeLine[0] ?? ''
        const playersText = typeLine.find((part) => /\d+\s+players/i.test(part)) ?? ''
        const set = (typeLine.find((part) => /^set\s/i.test(part)) ?? '').replace(/^set\s+/i, '')

        const date = isoDay(await field('Date'))

        /* "Spell Bounds Games·London, England·View on Melee": the venue, where
           it is, and the link out. The last part is a label for the anchor read
           below, not a place. */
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
   * Turns an organizer link into the event link it should have been.
   *
   * competitivehub sometimes publishes `/Hub/Organization/<id>` under its
   * "Melee.gg Link" instead of the event's own `/Tournament/View/<id>` - the
   * 2026-05-16 Red Seal PQ does. That page carries no rounds, so the import
   * dropped an otherwise complete 70-player event. The organizer's listing is
   * the same kind of DataTables endpoint everything else here talks to, so the
   * event can be found again by date and size.
   *
   * Anything unresolvable is returned untouched: the missing-link branch in
   * saveMeleePageContent then reports it, rather than the tournament vanishing.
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

    // Size first, date second: the same organizer's weekly 13-player event sits
    // one day either side of a 70-player qualifier, and the player count told us
    // apart from it far more reliably than a UTC day boundary does.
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
   * Pulls standings, pairings and decklists for each tournament.
   *
   * melee.gg renders those three tables client-side from DataTables endpoints,
   * so this talks to the endpoints directly instead of driving a browser
   * through the rendered DOM. No session or cookie is involved - the requests
   * only need the ajax header and a real user-agent (the default headless one
   * gets a 403).
   *
   * The browser is still used, but only by the two competitivehub methods
   * above; melee itself no longer needs one.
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

        // A page that states nothing either way counts as over, as every event
        // did before melee's flag was read: a markup change should not take the
        // winner off the whole archive.
        tournament.finished = rounds.every((round) => round.completed !== false)

        // One request per organization per run, and none at all for one already
        // seen: a day of events is often several flights of the same shop.
        if (organizerId) tournament.organizer = await this.fetchOrganizer(organizerId)

        // melee is the only source that states the format rather than implying
        // it, so it wins whenever it says anything at all.
        if (meleeFormat && meleeFormat !== tournament.format) {
          console.log(
            `[FORMAT] ${tournament.meleeLink}: ${tournament.format} -> ${meleeFormat} (melee)`
          )
          tournament.format = meleeFormat
        }
        console.log(`[DEBUG] ${tournament.meleeLink}: ${rounds.length} rounds`)

        /*
         * Standings come from the last round that publishes any, not from the
         * last round.
         *
         * An event with a top cut ends on `Finals`, a single match, and melee
         * answers GetRoundStandings for it with recordsTotal 0 - while every
         * round before it returns the whole field. Reading only the last round
         * therefore came back empty for exactly the events that ran furthest:
         * the tournament was filed as having no standings, and because this
         * table is also the deck-per-player fallback, every decklist it carried
         * went unattached. Measured on 442456 (29 players) and 455838 (493):
         * Finals 0 rows, every earlier round the full field with a list each.
         *
         * Walking back costs a request per empty round, and only on events that
         * currently yield nothing - which is where paying it is worth it.
         */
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
        // Only players who have actually uploaded an avatar are worth a request;
        // see fetchProfileImages.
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
            leader: deck.leader,
            base: deck.base,
            decklistUrl: deck.url,
          })
        }

        /*
         * Some events publish a list in the player's detail and nowhere in the
         * standings: melee shows it on hover, labelled Free-form. 466423 had 2
         * of 24 lists in the standings column and all but one in the details,
         * so reading the column alone was reading a twelfth of the event.
         * Asked only for the players the column left without a list.
         */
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

        // The standings too, and not only the pairings: where an organizer
        // publishes lists on one and not the other, this is the only path the
        // cards can travel.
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

        /*
         * Handed over and let go, rather than collected.
         *
         * A tournament carries every round, match and full decklist - a hundred
         * lists for a large event - and holding a window's worth of them was
         * what filled V8's heap and aborted the process, losing the whole run.
         * With a handler the caller writes each one as it lands, and nothing
         * accumulates; without one this still answers with the lot, for a
         * caller that wants them together.
         */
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
   * The round buttons are server-rendered, so one plain GET gives us both the
   * round ids the endpoints are keyed by and their display names.
   */
  /**
   * The format comes back with the rounds because it is in the same document:
   * this page is fetched once per tournament either way, and reading it here
   * costs nothing over fetching it again from somewhere else.
   */
  private async fetchTournamentPage(
    tournamentUrl: string
  ): Promise<{ rounds: MeleeRound[]; format?: Format; organizerId?: number }> {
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

  /**
   * One organization's contact block, fetched once per run.
   *
   * A day of events is often several flights of the same shop, and the page does
   * not change between them. The cache is per scrape rather than persisted
   * because the caller is what decides how stale is too stale.
   */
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
      // An organizer that cannot be read is a tournament that still imports:
      // this is a name beside a result, not the result.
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
   * The endpoints are DataTables server-side handlers: they reject a request
   * that does not describe every column, and without the ajax header they
   * answer with a full HTML page instead of JSON.
   *
   * Pages until recordsTotal is covered, so a 500-player event is not silently
   * truncated to the first page.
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
   * Player avatars, one profile page per player.
   *
   * The standings rows carry a numeric player id and a `ProfileImageVersion`,
   * but not the image URL: melee stores avatars under a per-user GUID that only
   * appears in the rendered profile page, so there is no URL to derive. The
   * version is still what makes this cheap - it is 0 for every player who never
   * uploaded one (roughly four in five), and those are skipped entirely rather
   * than fetched and discarded.
   *
   * A failure here is not a failure of the import: a tournament is worth having
   * without its avatars, so a bad response drops that one player and moves on.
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

  /**
   * The list a player registered, from their detail rather than the standings:
   * the hover panel, which on some events is the only place it is published.
   */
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

  /** See fetchDecklistPages, which is the same work without a scrape around it. */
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
/**
 * competitivehub's date is the local event day while melee's StartDate is UTC,
 * so a US evening event lands on the next UTC day and a 00:00Z one on the
 * previous. One day either side covers that; the player count breaks the tie.
 */
const DATE_TOLERANCE_DAYS = 1
const MELEE_TIMEOUT_MS = 30_000
const MELEE_PAGE_SIZE = 500
const DECKLIST_CONCURRENCY = 6
const PROFILE_CONCURRENCY = 6

/**
 * Releases the connection before the failure is reported.
 *
 * undici keeps a socket pinned to a response until its body is read or
 * cancelled, and a bare `throw` on a non-ok response reads neither. Enough of
 * those and the pool holds no free socket, so every later fetch waits on one
 * that never comes back: the worker goes silent mid-import while still holding
 * the job, and the queue behind it stops moving. Measured on the wedged worker:
 * 123 open connections against a concurrency of six.
 */
async function released(response: Response, message: string): Promise<Error> {
  // A body already consumed or errored rejects here, and that must not mask the
  // HTTP failure we are actually reporting.
  await response.body?.cancel().catch(() => {})
  return new Error(message)
}
/** The one place a player's avatar URL is written out, in their profile page. */
const PROFILE_IMAGE_PATTERN =
  /https:\/\/cdn\.melee\.gg\/userphotos\/userprofiles\/[0-9a-f-]+\.[a-z]+(?:\?v=\d+)?/i
/**
 * Not cosmetic: melee answers Chromium's default headless user-agent with a
 * 403 block page.
 */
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

type MeleePlayer = {
  /** The player's registration in this event, which is what GetPlayerDetails takes. */
  ID?: number | null
  DisplayName?: string | null
  Username?: string | null
  /** 0 for a player who never uploaded an avatar; see fetchProfileImages. */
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
type MeleeStandingRow = {
  Rank?: number | null
  Team?: { Players?: MeleePlayer[] | null } | null
  Decklists?: MeleeDecklist[] | null
}

const UNKNOWN_DECK = { leader: 'Unknown', base: 'Unknown', url: null as string | null }

function playerName(players?: MeleePlayer[] | null): string {
  // Decoded on both the standings and the pairings path - they are the same
  // function, so the name a player is keyed by cannot differ between them.
  return decodeEntities(players?.[0]?.DisplayName?.trim() ?? '') || 'Unknown'
}

/**
 * Decklist names read "Leader, Subtitle - Base", and leaders themselves can
 * contain a hyphen (Obi-Wan), so the split is on the last one - same rule the
 * DOM version used.
 */
export function parseDeckName(input: string): { leader: string; base: string } {
  const raw = decodeEntities(input)
  if (!raw || raw === '-') return { leader: 'Unknown', base: 'Unknown' }
  if (isUnnamedDeck(raw)) return { leader: 'Unknown', base: 'Unknown' }

  const lastDash = raw.lastIndexOf('-')
  const leader = lastDash === -1 ? raw.trim() : raw.slice(0, lastDash).trim()
  const base = lastDash === -1 ? '' : raw.slice(lastDash + 1).trim()

  /*
   * The two are read together, because the title is one string. Where the
   * leader is not a name, what follows the last hyphen is not a base either -
   * it is wherever that hyphen happened to fall. "47, Exclamation:" is short
   * enough and clean enough to pass on its own, and it is the tail end of a
   * title that listed forty cards.
   */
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
 * Melee HTML-escapes card names, and plenty of Star Wars names are accented:
 * Sabe, Padme and Chirrut all come back as `&#233;` and friends. Numeric
 * entities have to be decoded as well as the named ones, or the name never
 * matches a printing and the entry loses its leader.
 */
function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&[a-z]+;/gi, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity)
}

/**
 * Melee's own verdict on a list, which it prints and we never read.
 *
 * A list it rejects carries a warning triangle and the words `Not Valid` where a
 * good one carries the `Visual View` button. Matched on both the icon and the
 * words rather than on the words alone: the page is fetched with
 * `accept-language: en-US`, so the English is not an accident, but a label is a
 * label and an icon is structure.
 */
const NOT_VALID = /fa-exclamation-triangle[\s\S]{0,200}?Not\s+Valid/i

/**
 * What melee says the list holds, from the line above the cards:
 *   <span class="text-nowrap">Deck: 52 cards</span> • Sideboard: 10 cards
 *
 * Its tally, not ours, which is the point: compared against what we actually
 * read it says whether a list arrived whole. A page that does not carry them
 * answers null, and nothing is claimed.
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
 * The cards as the page lists them, with the printing melee resolved each to.
 *
 * Read from the rendered list rather than from `<pre id="decklist-text">`, which
 * is the same cards written as plain text. The difference is the link:
 *
 *   <div class="decklist-category-title">Ground Unit (17)</div>
 *   <div class="decklist-record">
 *     <span class="decklist-record-quantity">3</span>
 *     <a class="decklist-record-name" href="/Card/View/previzsla-strongwilledruler?…">Pre Vizsla | Strong-Willed Ruler</a>
 *
 * Two things the text cannot give. The zone comes from the category heading -
 * `Leader`, `Base` and `Sideboard` are categories of their own - instead of from
 * four words inside a block of text, where a card named like a heading would
 * move every card after it. And the slug names the printing, which settles the
 * lists that write "Millennium Falcon" for a card the catalog holds five
 * different versions of, all legal in the same format.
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
        /*
         * Every other heading is a card type - Ground Unit, Event, Upgrade -
         * and they are all the main deck. Listing the ones we know instead
         * would mean a set that introduces a type nobody predicted quietly
         * loses its cards.
         */
        found.mainDeck.push({ name, quantity: Number(quantity), slug })
      }
    }
  }

  return found
}

const totalCards = (cards: CardData[]) => cards.reduce((sum, card) => sum + card.quantity, 0)

/**
 * One decklist page, read whole: the cards, what melee calls them, and what it
 * says about the list.
 *
 * The rendered list is the source and the text block is the fallback, for a page
 * whose markup we no longer recognise. That is the failure worth planning for -
 * melee redesigns, and losing the slugs is better than losing every card.
 */
/**
 * Decklist pages over plain HTTP, several at a time.
 *
 * A free function rather than a method because it needs nothing from a scrape:
 * given a handful of URLs it answers what melee published at them, which is
 * what the importer wants during a run and what `decklists:reread` wants
 * without one.
 *
 * melee.gg server-renders the whole list - the cards, their links and its own
 * verdict on it - into the first response, so driving a page to it means paying
 * for a full navigation, asset loading and script execution to read markup that
 * was already there. Measured over the same 12 real decklists: ~4.4s each
 * through a headless page, ~248ms each over HTTP, ~74ms at 6 in flight.
 *
 * A page that cannot be fetched is left out of the answer rather than throwing:
 * one list nobody can read must not cost the tournament it belongs to.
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
 * The same work, with every list kept.
 *
 * For the import, which reads one day of events - a few hundred lists whose
 * parsed form is wanted together, because the tournament they belong to is
 * persisted in one go afterwards. Rereading the archive must not use this: sixty
 * thousand parsed lists do not fit in the heap a container gives the API, and
 * holding them buys nothing, since each one is written on its own. See
 * streamDecklistPages.
 */
export async function fetchDecklistPages(
  urls: string[],
  onProgress?: (done: number, total: number) => void
): Promise<Record<string, DecklistData>> {
  const decklists: Record<string, DecklistData> = {}
  await streamDecklistPages(urls, (url, list) => void (decklists[url] = list), onProgress)
  return decklists
}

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

  /*
   * Complete when our tally matches melee's, partial when it does not, and
   * absent when there was nothing to read.
   *
   * A list melee rejects keeps the leader and base it named - the mark is about
   * the tournament's rules, not about the names being false - but its cards do
   * not count, so the zones are dropped and the state says why.
   */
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

/** Same shape the browser path produced, so nothing downstream changes. */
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

  /*
   * A list with no MainDeck heading is not a list.
   *
   * melee exports one of these when a registration is broken - every card falls
   * under `Leader`, so the loop above assigns the leader once per line and the
   * last card of the deck wins. What came out was an entry whose leader was
   * whatever happened to be printed last and whose deck was empty, recorded as
   * fact. Reading it as no list at all is the truth, and it is already a state
   * the rest of the app handles: it counts as a missing deck.
   */
  if (!sawMainDeck) {
    return { leader: 'Unknown', base: 'Unknown', mainDeck: [], sideboard: [], ...UNREAD }
  }

  return { leader, base, mainDeck, sideboard, state: 'complete', declared: null }
}

/*
 * The text block carries no verdict and no tally, so a list read from it can
 * only be complete or absent - never partial, which is a comparison, and never
 * invalid, which only the page says.
 */
const UNREAD = { state: 'absent' as const, declared: null }
