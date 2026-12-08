import { ASPECTS, COMMON_BASE_SUFFIX } from '#constants/star_wars'

/** One opponent archetype from a Karabast deck's export, in this site's names. */
export type KarabastRecord = {
  leader: string
  base: string
  wins: number
  losses: number
  draws: number
}

export type KarabastParse =
  { ok: true; records: KarabastRecord[] } | { ok: false; reason: 'empty' | 'unreadable' }

/**
 * Reads the CSV a Karabast deck page exports (its "opponent stats"): one row per
 * opponent leader and base, with the games won and lost against it.
 *
 * Karabast keeps nothing finer than this - no dates, no turn order, no single
 * games - so the totals are all there is to read. Rows naming the same
 * archetype are summed, since two of Karabast's base groups can land on one of
 * ours.
 */
export function parseKarabastStats(text: string): KarabastParse {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
  if (lines.length === 0) return { ok: false, reason: 'empty' }

  const header = splitCsvLine(lines[0]).map((name) => name.trim().toLowerCase())
  const column = (name: string) => header.indexOf(name)
  const leaderAt = column('opponentleader')
  const baseAt = column('opponentbase')
  const winsAt = column('wins')
  const lossesAt = column('losses')
  // Not in today's export; read when it appears, since Karabast records draws.
  const drawsAt = column('draws')
  if (leaderAt < 0 || baseAt < 0 || winsAt < 0 || lossesAt < 0) {
    return { ok: false, reason: 'unreadable' }
  }

  const byArchetype = new Map<string, KarabastRecord>()
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line)
    const leader = karabastLeader(cells[leaderAt] ?? '')
    const base = karabastBase(cells[baseAt] ?? '')
    const wins = count(cells[winsAt])
    const losses = count(cells[lossesAt])
    const draws = drawsAt < 0 ? 0 : count(cells[drawsAt])
    if (!leader || !base || wins === null || losses === null || draws === null) continue

    const key = `${leader}||${base}`
    const record = byArchetype.get(key) ?? { leader, base, wins: 0, losses: 0, draws: 0 }
    record.wins += wins
    record.losses += losses
    record.draws += draws
    byArchetype.set(key, record)
  }

  const records = [...byArchetype.values()].filter(
    (record) => record.wins + record.losses + record.draws > 0
  )
  if (records.length === 0) return { ok: false, reason: lines.length > 1 ? 'unreadable' : 'empty' }
  return { ok: true, records }
}

/** Karabast writes "Name | Subtitle"; this site's archetypes say "Name, Subtitle". */
export function karabastLeader(raw: string): string {
  return raw.trim().replace(/\s*\|\s*/, ', ')
}

/**
 * Karabast folds the common bases into groups by hit points and aspect, which are
 * exactly this site's archetypes for them: the plain 30 HP bases are the aspect,
 * LOF's 28 HP Force bases and LAW's 27 HP ones that ignore the aspect penalty take
 * the same suffix baseArchetype gives them. A rarer base comes by its own name.
 */
export function karabastBase(raw: string): string {
  const name = raw.trim()
  const group = name.match(/^\d+hp-([a-z]+)(-force|-aspectpenalty)?-base$/i)
  if (!group) return name

  const aspect = ASPECTS.find((candidate) => candidate.toLowerCase() === group[1].toLowerCase())
  if (!aspect) return name
  if (group[2]?.toLowerCase() === '-force') return aspect + COMMON_BASE_SUFFIX.LOF
  if (group[2]?.toLowerCase() === '-aspectpenalty') return aspect + COMMON_BASE_SUFFIX.LAW
  return aspect
}

function count(cell: string | undefined): number | null {
  const value = Number((cell ?? '').trim())
  return Number.isInteger(value) && value >= 0 ? value : null
}

/** One CSV line, with quoted cells that may hold commas and doubled quotes. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let at = 0; at < line.length; at++) {
    const char = line[at]
    if (quoted) {
      if (char === '"' && line[at + 1] === '"') {
        cell += '"'
        at++
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      cells.push(cell)
      cell = ''
    } else {
      cell += char
    }
  }
  cells.push(cell)
  return cells
}
