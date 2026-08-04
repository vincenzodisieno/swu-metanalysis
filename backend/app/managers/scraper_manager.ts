/* eslint-disable @unicorn/no-await-expression-member -- scraping reads members straight off awaited Playwright locators throughout; extracting each to a temp would bloat the file */
import { type Page } from 'playwright'
import { DateTime } from 'luxon'
import { BASE_ARCHETYPE_MAP } from '#constants/star_wars'
import type { CardData, DecklistData } from '#constants/matches'
import type { Format, LeaderboardEntry } from '#constants/tournaments'

export type TournamentData = {
  type?: string
  players?: number
  set?: string
  date?: string
  location?: string
  country?: string
  structure?: string
  meleeLink?: string
  format: Format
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
  link: string
  phase: 'metadata' | 'scrape' | 'persist'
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

export type ScrapeContentProgress = (event: {
  done: number
  total: number
  message: string
}) => void

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

export default class ScraperManager {
  private page: Page

  constructor(page: Page) {
    this.page = page
  }

  public async getTournamentsByDate(date: DateTime): Promise<string[]> {
    const page = this.page

    const tournamentUrls: string[] = []

    const targetUrl = 'https://www.swu-competitivehub.com/tournaments-results'
    const targetDateString = date.toISODate()
    console.log(`Navigating to: ${targetUrl}`)
    console.log(`Looking for tournaments on: ${targetDateString}`)

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded' })
    console.log('Page loaded! Waiting for JS DataTables to render...')
    await page.waitForTimeout(3000)

    try {
      const bannerAcceptButton = page.locator('button[onclick="__npcmp(\'save\')"]')

      await bannerAcceptButton.waitFor({ state: 'visible', timeout: 5000 })
      await bannerAcceptButton.click()
      console.log('✅ Cookie banner accepted and closed.')

      await page.waitForTimeout(500)
    } catch {
      console.log('No cookie banner found (or it took too long). Moving on.')
    }

    let keepSearching = true

    while (keepSearching) {
      const rows = await page.locator('#tableTournaments tbody tr').all()

      for (const row of rows) {
        const dateText = await row.locator('td:nth-child(1)').textContent()

        if (!dateText) continue

        const rowDate = DateTime.fromISO(dateText.trim())
        if (!rowDate.isValid) continue

        if (rowDate < date) {
          console.log(`Reached an older date (${dateText}). Stopping search.`)
          keepSearching = false
          break
        }

        if (rowDate.hasSame(date, 'day')) {
          const link = await row.locator('td:nth-child(2) a').getAttribute('href')
          if (link) {
            console.log(`Found matching tournament: ${link}`)
            tournamentUrls.push(link)
          }
        }
      }

      if (!keepSearching) break

      const nextButton = page.locator('#tableTournaments_next')
      const buttonClass = await nextButton.getAttribute('class')

      if (buttonClass && buttonClass.includes('disabled')) {
        console.log('Reached the end of the table pagination.')
        break
      }

      console.log('Target date not fully covered yet. Clicking "Next" page...')
      await nextButton.click()
      await page.waitForTimeout(1000)
    }

    console.log(`✅ Scraping complete! Found ${tournamentUrls.length} tournaments.`)
    return tournamentUrls
  }

  public async scrapeTournamentPages(
    urls: string[],
    onProgress?: ScrapePageProgress
  ): Promise<ScrapePagesResult> {
    const page = this.page

    const tournaments: TournamentData[] = []
    const failed: ScrapeFailure[] = []

    for (const [index, targetUrl] of urls.entries()) {
      try {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await page.waitForTimeout(3000)

        const type = await page.locator('.event-level').textContent()
        const playersText = await page
          .locator('div.ct-text-block:has-text("players") span')
          .first()
          .textContent()
        const set = await page.locator('div[set]').first().getAttribute('set')
        const date = await page
          .locator('div:has(> b:has-text("Date:")) + div span')
          .first()
          .textContent()

        const locationBlock = await page
          .locator('div.ct-div-block:has(> div > b:has-text("Location:"))')
          .textContent()
        const location = locationBlock
          ? locationBlock
              .replace('Location:', '')
              .replace('Melee.gg Link', '')
              .replace(/\//g, '')
              .replace(/\s+/g, ' ')
              .trim()
          : ''

        const structureBlock = await page
          .locator('div.ct-div-block:has(> div > b:has-text("Structure:"))')
          .textContent()
        const structure = structureBlock ? structureBlock.replace('Structure:', '').trim() : ''

        const meleeLink = await page.locator('a:has-text("Melee.gg Link")').getAttribute('href')

        const rawType = type?.trim() || ''
        const isLimited = rawType.endsWith('Limited')
        const isEternal = rawType.endsWith('Eternal')
        const format: Format = isLimited ? 'Limited' : isEternal ? 'Eternal' : 'Premier'

        const cleanType = rawType.replace(/\s+(Limited|Eternal)$/i, '').trim()

        tournaments.push({
          type: cleanType,
          players: playersText ? Number.parseInt(playersText.trim(), 10) : undefined,
          set: set?.trim(),
          date: date?.trim(),
          location: location,
          country: location?.split(',').pop()?.trim(),
          structure: structure,
          meleeLink: meleeLink?.trim(),
          format: format,
        })
      } catch (error) {
        console.error(`❌ Failed to read tournament page ${targetUrl}: ${errorMessage(error)}`)
        failed.push({ link: targetUrl, phase: 'metadata', reason: errorMessage(error) })
      }

      onProgress?.(index + 1, urls.length)
    }

    return { tournaments, failed }
  }

  public async saveMeleePageContent(
    data: TournamentData[],
    onProgress?: ScrapeContentProgress
  ): Promise<ScrapeResult> {
    const page = this.page
    const allTournamentData: ScrapedTournamentData[] = []
    const failed: ScrapeFailure[] = []

    const parseDeck = (rawStr: string) => {
      if (!rawStr || rawStr === '-') return { leader: 'Unknown', base: 'Unknown' }
      const lastDash = rawStr.lastIndexOf('-')
      if (lastDash === -1) return { leader: rawStr.trim(), base: 'Unknown' }
      return {
        leader: rawStr.substring(0, lastDash).trim(),
        base: rawStr.substring(lastDash + 1).trim(),
      }
    }

    const STANDINGS_WEIGHT = 0.2
    const ROUNDS_WEIGHT = 0.5
    const DECKLISTS_WEIGHT = 0.3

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
        console.log(`Navigating to tournament: ${tournament.meleeLink}`)
        await page.goto(tournament.meleeLink, { waitUntil: 'domcontentloaded', timeout: 30000 })
        await page.waitForTimeout(3000)

        const cookieAcceptBtn = page.locator('#allowAllButton')
        if (await cookieAcceptBtn.isVisible()) {
          await cookieAcceptBtn.click()
          await page
            .locator('.modal-backdrop')
            .waitFor({ state: 'hidden', timeout: 5000 })
            .catch(() => {})
          await page.waitForTimeout(1000)
        }

        console.log(`[DEBUG] Phase 1: Scraping Standings/Leaderboard...`)
        const playerDeckMap = new Map<
          string,
          { leader: string; base: string; url: string | null }
        >()
        const currentTournamentLeaderboard: LeaderboardEntry[] = []

        const standingsTableWrapper = page.locator('#tournament-standings-table_wrapper')

        if (await standingsTableWrapper.isVisible()) {
          console.log(`[DEBUG] Standings table found. Waiting for data to load...`)
          await standingsTableWrapper.scrollIntoViewIfNeeded()

          await page
            .locator('#tournament-standings-table_processing')
            .waitFor({ state: 'hidden', timeout: 15000 })
            .catch(() => {})
          await page
            .locator('#tournament-standings-table .pulse-container')
            .first()
            .waitFor({ state: 'hidden', timeout: 15000 })
            .catch(() => {})
          await page.waitForTimeout(2000)

          const stdVisibilityBtn = page.locator(
            '#accordion-tournament-standings-table .data-tables-settings-dropdown-button'
          )
          if (await stdVisibilityBtn.isVisible()) {
            await stdVisibilityBtn.click()
            await page.waitForTimeout(1000)

            const stdResultsPerPage = page.locator(
              '#accordion-tournament-standings-table .card-header-title',
              { hasText: 'Results Per Page' }
            )
            if (await stdResultsPerPage.isVisible()) {
              await stdResultsPerPage.click()
              await page.waitForTimeout(500)
            }

            const stdRadio500 = page.locator(
              '#accordion-tournament-standings-table input[type="radio"][value="500"]'
            )
            if (await stdRadio500.isVisible()) {
              await stdRadio500.click({ force: true })
            }

            const stdApplyBtn = page.locator(
              '#accordion-tournament-standings-table .data-tables-settings-apply-button'
            )
            if (await stdApplyBtn.isVisible()) {
              console.log(`[DEBUG] Applying 500 rows per page to Standings...`)
              await stdApplyBtn.click()

              await page
                .locator('#tournament-standings-table .pulse-container')
                .first()
                .waitFor({ state: 'hidden', timeout: 15000 })
                .catch(() => {})
              await page
                .locator('#tournament-standings-table_processing')
                .waitFor({ state: 'hidden', timeout: 15000 })
                .catch(() => {})
              await page.waitForTimeout(2000)
            }
          }

          const stdPageOneBtn = page.locator('#tournament-standings-table_paginate span a').first()
          if (await stdPageOneBtn.isVisible()) {
            const isCurrent = await stdPageOneBtn.evaluate((el) => el.classList.contains('current'))
            if (!isCurrent) {
              await stdPageOneBtn.click()
              await page
                .locator('#tournament-standings-table .pulse-container')
                .first()
                .waitFor({ state: 'hidden', timeout: 5000 })
                .catch(() => {})
              await page.waitForTimeout(1000)
            }
          }

          let hasNextStdPage = true
          let stdPageCount = 1

          while (hasNextStdPage) {
            console.log(`[DEBUG] Processing Standings Page ${stdPageCount}...`)
            const rows = page.locator('#tournament-standings-table tbody tr')
            const rowCount = await rows.count()
            console.log(`[DEBUG] Found ${rowCount} rows on Standings page ${stdPageCount}.`)

            for (let j = 0; j < rowCount; j++) {
              const row = rows.nth(j)
              if ((await row.locator('.dataTables_empty').count()) > 0) continue

              const rawRank = await row.locator('.Rank-column').textContent()
              const rank = Number.parseInt(rawRank?.trim() || '0', 10)

              const rawPlayerName =
                (await row.locator('.Player-column').textContent())?.trim() || 'Unknown'
              const playerName = rawPlayerName.split('\n')[0].trim()

              const deckColumn = row.locator('.Decklists-column')
              let deckUrl: string | null = null
              let deckString = ''

              if ((await deckColumn.count()) > 0) {
                const deckAnchor = deckColumn.locator('a').first()

                if ((await deckAnchor.count()) > 0) {
                  deckString = (await deckAnchor.textContent())?.trim() || ''
                  const href = await deckAnchor.getAttribute('href')
                  deckUrl = href
                    ? href.startsWith('http')
                      ? href
                      : `https://melee.gg${href}`
                    : null
                } else {
                  deckString = (await deckColumn.textContent())?.trim() || ''
                }
              }

              const parsedDeck = parseDeck(deckString)

              playerDeckMap.set(playerName, {
                leader: parsedDeck.leader,
                base: parsedDeck.base,
                url: deckUrl,
              })

              currentTournamentLeaderboard.push({
                rank: rank,
                playerName: playerName,
                leader: parsedDeck.leader,
                base: BASE_ARCHETYPE_MAP[parsedDeck.base] ?? 'Unknown',
                decklistUrl: deckUrl,
              })
            }

            const nextBtn = page.locator('#tournament-standings-table_next')
            const isDisabled = await nextBtn.evaluate((el) => el.classList.contains('disabled'))

            if (!isDisabled) {
              await nextBtn.click()
              await page
                .locator('#tournament-standings-table .pulse-container')
                .first()
                .waitFor({ state: 'hidden', timeout: 5000 })
                .catch(() => {})
              await page.waitForTimeout(1000)
              stdPageCount++
            } else {
              hasNextStdPage = false
            }
          }
          console.log(`[DEBUG] Extracted ${playerDeckMap.size} player decklists from Standings.`)
        } else {
          console.log(`[DEBUG] Standings table wrapper was NOT visible!`)
        }

        report(STANDINGS_WEIGHT, 'scraped standings')

        console.log(`[DEBUG] Phase 2: Scraping Match Pairings...`)

        const pairingsTableWrapper = page.locator('#tournament-pairings-table_wrapper')
        if (await pairingsTableWrapper.isVisible()) {
          await pairingsTableWrapper.scrollIntoViewIfNeeded()
          await page
            .locator('#tournament-pairings-table_processing')
            .waitFor({ state: 'hidden', timeout: 15000 })
            .catch(() => {})
          await page
            .locator('#tournament-pairings-table .pulse-container')
            .first()
            .waitFor({ state: 'hidden', timeout: 15000 })
            .catch(() => {})
          await page.waitForTimeout(2000)
        }

        const visibilityBtn = page.locator(
          '#accordion-tournament-pairings-table .data-tables-settings-dropdown-button'
        )
        if (await visibilityBtn.isVisible()) {
          await visibilityBtn.click()
          await page.waitForTimeout(1000)

          const resultsPerPageHeader = page.locator(
            '#accordion-tournament-pairings-table .card-header-title',
            { hasText: 'Results Per Page' }
          )
          if (await resultsPerPageHeader.isVisible()) {
            await resultsPerPageHeader.click()
            await page.waitForTimeout(500)
          }

          const radio500 = page.locator(
            '#accordion-tournament-pairings-table input[type="radio"][value="500"]'
          )
          if (await radio500.isVisible()) {
            await radio500.click({ force: true })
          }

          const applyBtn = page.locator(
            '#accordion-tournament-pairings-table .data-tables-settings-apply-button'
          )
          if (await applyBtn.isVisible()) {
            await applyBtn.click()
            await page
              .locator('#tournament-pairings-table .pulse-container')
              .first()
              .waitFor({ state: 'hidden', timeout: 15000 })
              .catch(() => {})
            await page
              .locator('#tournament-pairings-table_processing')
              .waitFor({ state: 'hidden', timeout: 15000 })
              .catch(() => {})
            await page.waitForTimeout(1000)
          }
        }

        const roundButtonsLocator = page.locator(
          '#pairings-round-selector-container .round-selector'
        )
        await roundButtonsLocator.first().waitFor({ state: 'visible' })
        const count = await roundButtonsLocator.count()
        const currentTournamentRounds: RoundData[] = []

        for (let i = 0; i < count; i++) {
          const name = await roundButtonsLocator.nth(i).textContent()
          const roundName = name?.trim() || `Round_${i + 1}`

          const roundData: RoundData = {
            roundName: roundName,
            matches: [],
          }

          const button = roundButtonsLocator.nth(i)
          await button.scrollIntoViewIfNeeded()
          await button.click()

          await page
            .locator('#tournament-pairings-table .pulse-container')
            .first()
            .waitFor({ state: 'hidden', timeout: 15000 })
            .catch(() => {})
          await page
            .locator('#tournament-pairings-table_processing')
            .waitFor({ state: 'hidden', timeout: 15000 })
            .catch(() => {})
          await page.waitForTimeout(1000)

          const pageOneBtn = page.locator('#tournament-pairings-table_paginate span a').first()
          if (await pageOneBtn.isVisible()) {
            const isCurrent = await pageOneBtn.evaluate((el) => el.classList.contains('current'))
            if (!isCurrent) {
              await pageOneBtn.click()
              await page
                .locator('#tournament-pairings-table .pulse-container')
                .first()
                .waitFor({ state: 'hidden', timeout: 5000 })
                .catch(() => {})
              await page.waitForTimeout(1000)
            }
          }

          let hasNextPage = true
          while (hasNextPage) {
            const rows = page.locator('#tournament-pairings-table tbody tr')
            const rowCount = await rows.count()

            for (let j = 0; j < rowCount; j++) {
              const row = rows.nth(j)
              if ((await row.locator('.dataTables_empty').count()) > 0) continue

              const teamLocators = row.locator('.Teams-column .match-table-team-container')

              const rawP1Name = (await teamLocators.nth(0).textContent())?.trim() || 'Unknown'
              const p1Name = rawP1Name.split('\n')[0].trim()

              const p2Count = await teamLocators.count()
              const rawP2Name =
                p2Count > 1 ? (await teamLocators.nth(1).textContent())?.trim() || 'BYE' : 'BYE'
              const p2Name = rawP2Name.split('\n')[0].trim()

              const deckLocators = row.locator('.Decklists-column .match-table-team-container')
              const deckCount = await deckLocators.count()
              const extractRowDeck = async (idx: number) => {
                if (deckCount <= idx) return null
                const cell = deckLocators.nth(idx)
                const anchor = cell.locator('a').first()
                let deckString = ''
                let url: string | null = null
                if ((await anchor.count()) > 0) {
                  deckString = (await anchor.textContent())?.trim() || ''
                  const href = await anchor.getAttribute('href')
                  url = href ? (href.startsWith('http') ? href : `https://melee.gg${href}`) : null
                } else {
                  deckString = (await cell.textContent())?.trim() || ''
                }
                if (!deckString && !url) return null
                return { ...parseDeck(deckString), url }
              }

              const p1Deck = (await extractRowDeck(0)) ??
                playerDeckMap.get(p1Name) ?? { leader: 'Unknown', base: 'Unknown', url: null }
              const p2Deck = (await extractRowDeck(1)) ??
                playerDeckMap.get(p2Name) ?? { leader: 'Unknown', base: 'Unknown', url: null }

              const resultString =
                (await row.locator('.ResultString-column').textContent())?.trim() || ''
              let winner = 'Unknown'
              let score = [0, 0, 0]

              if (resultString.includes(' won ')) {
                const splitRes = resultString.split(' won ')
                winner = splitRes[0].trim()
                const parsedScores = splitRes[1].split('-').map(Number)
                score = [parsedScores[0] || 0, parsedScores[1] || 0, parsedScores[2] || 0]
              } else if (resultString.toLowerCase().includes('draw')) {
                winner = 'Draw'
                const match = resultString.match(/(\d+)-(\d+)-(\d+)/)
                if (match) {
                  score = [Number(match[1]), Number(match[2]), Number(match[3])]
                } else {
                  score = [0, 0, 1]
                }
              }

              roundData.matches.push({
                player1: {
                  name: p1Name,
                  leader: p1Deck.leader,
                  base: p1Deck.base,
                  decklistUrl: p1Deck.url,
                },
                player2: {
                  name: p2Name,
                  leader: p2Deck.leader,
                  base: p2Deck.base,
                  decklistUrl: p2Deck.url,
                },
                winner: winner,
                score: score,
              })
            }

            const nextBtn = page.locator('#tournament-pairings-table_next')
            const isDisabled = await nextBtn.evaluate((el) => el.classList.contains('disabled'))

            if (!isDisabled) {
              await nextBtn.click()
              await page
                .locator('#tournament-pairings-table .pulse-container')
                .first()
                .waitFor({ state: 'hidden', timeout: 5000 })
                .catch(() => {})
              await page.waitForTimeout(1000)
            } else {
              hasNextPage = false
            }
          }
          currentTournamentRounds.push(roundData)
          report(STANDINGS_WEIGHT + ROUNDS_WEIGHT * ((i + 1) / count), `round ${i + 1}/${count}`)
        }

        console.log(`[DEBUG] Phase 3: Scraping individual decklists...`)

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

        allTournamentData.push({
          tournament: tournament,
          leaderboard: currentTournamentLeaderboard,
          rounds: currentTournamentRounds,
        })
      } catch (error) {
        console.error(`❌ Error scraping tournament ${tournament.meleeLink}:`, errorMessage(error))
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
   * Decklists come over plain HTTP rather than through the browser.
   *
   * melee.gg server-renders the whole list into <pre id="decklist-text">, so
   * driving a page to it means paying for a full navigation, asset loading and
   * script execution to read markup that was already in the first response.
   * Measured over the same 12 real decklists: ~4.4s each through a headless
   * page, ~248ms each over HTTP, ~74ms at 6 in flight.
   *
   * Accept-Language is pinned for the same reason the browser context pins its
   * locale - melee localizes by it, and everything downstream is English.
   */
  private async fetchDecklists(
    urls: string[],
    onProgress?: (done: number, total: number) => void
  ): Promise<Record<string, DecklistData>> {
    const decklists: Record<string, DecklistData> = {}
    const queue = [...urls]
    let done = 0

    const worker = async () => {
      for (;;) {
        const url = queue.shift()
        if (!url) return
        try {
          const response = await fetch(url, {
            headers: { 'user-agent': DECKLIST_USER_AGENT, 'accept-language': 'en-US' },
            signal: AbortSignal.timeout(DECKLIST_TIMEOUT_MS),
          })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const text = extractDecklistText(await response.text())
          if (text === null) throw new Error('decklist-text block not found')
          decklists[url] = parseDecklist(text)
        } catch (error) {
          console.error(`Failed to fetch decklist at ${url}: ${errorMessage(error)}`)
        }
        onProgress?.(++done, urls.length)
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(DECKLIST_CONCURRENCY, urls.length || 1) }, worker)
    )

    return decklists
  }
}

const DECKLIST_CONCURRENCY = 6
const DECKLIST_TIMEOUT_MS = 30_000
const DECKLIST_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&nbsp;': ' ',
}

function extractDecklistText(html: string): string | null {
  const match = html.match(/<pre[^>]*id=["']decklist-text["'][^>]*>([\s\S]*?)<\/pre>/i)
  if (!match) return null
  return match[1].replace(
    /&(?:amp|lt|gt|quot|nbsp|#39|#x27);/gi,
    (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity
  )
}

/** Same shape the browser path produced, so nothing downstream changes. */
function parseDecklist(raw: string): DecklistData {
  let leader = 'Unknown'
  let base = 'Unknown'
  const mainDeck: CardData[] = []
  const sideboard: CardData[] = []
  let currentSection = ''

  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue

    if (['MainDeck', 'Leader', 'Base', 'Sideboard'].includes(trimmed)) {
      currentSection = trimmed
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

  return { leader, base: BASE_ARCHETYPE_MAP[base] ?? 'Unknown', mainDeck, sideboard }
}
