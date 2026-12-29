import { DateTime } from 'luxon'
import Card from '#models/card'
import DeckCard from '#models/deck_card'
import Entry from '#models/entry'
import Match from '#models/match'
import Player from '#models/player'
import Round from '#models/round'
import Tournament from '#models/tournament'
import { cardKey } from '#constants/cards'

/**
 * A field small enough to count by hand, in a country of its own so that whatever the
 * development database holds stays out of the figures.
 */
export type Deck = { leader: string; base: string }

export const HERA: Deck = { leader: 'Hera Syndulla', base: 'Echo Base' }
export const THRAWN: Deck = { leader: 'Grand Admiral Thrawn', base: 'Security Complex' }

let seq = 0
const unique = () => `${Date.now()}-${seq++}`

export type Event = { tournament: Tournament; round: Round }

export async function createEvent(
  country: string,
  options: Partial<{ players: number; cutSize: number; date: string; type: string }> = {}
): Promise<Event> {
  const tournament = await Tournament.create({
    type: options.type ?? 'Planetary Qualifier',
    players: options.players ?? 32,
    cutSize: options.cutSize ?? 8,
    set: 'LAW',
    date: DateTime.fromISO(options.date ?? '2026-06-06'),
    location: 'Small Shop, Piccolo Town',
    structure: '3 Rounds Swiss',
    meleeLink: `https://melee.gg/Tournament/View/small-${unique()}`,
    country,
    format: 'Premier',
    finished: true,
  })
  const round = await Round.create({ tournamentId: tournament.id, name: 'Round 1' })
  return { tournament, round }
}

export async function enter(
  { tournament }: Event,
  deck: Deck,
  options: { rank?: number; player?: Player } = {}
): Promise<Entry> {
  const player = options.player ?? (await Player.create({ name: `Small ${unique()}` }))
  return Entry.create({
    tournamentId: tournament.id,
    playerId: player.id,
    leaderName: deck.leader,
    baseName: deck.base,
    rank: options.rank ?? null,
  })
}

/** Both stored sides of one match, the way the import writes them. */
export async function beats({ round }: Event, winner: Entry, loser: Entry) {
  const side = { roundId: round.id, draws: 0 }
  await Match.create({
    ...side,
    entryId: winner.id,
    opponentEntryId: loser.id,
    winner: 'player',
    wins: 2,
    losses: 0,
    original: true,
  })
  await Match.create({
    ...side,
    entryId: loser.id,
    opponentEntryId: winner.id,
    winner: 'opponent',
    wins: 0,
    losses: 2,
    original: false,
  })
}

/** Two players who agree before the first game: melee writes three drawn ones. */
export async function agreeToDraw({ round }: Event, one: Entry, other: Entry) {
  const drawn = { roundId: round.id, winner: 'draw' as const, wins: 0, losses: 0, draws: 3 }
  await Match.create({ ...drawn, entryId: one.id, opponentEntryId: other.id, original: true })
  await Match.create({ ...drawn, entryId: other.id, opponentEntryId: one.id, original: false })
}

export async function bye({ round }: Event, entry: Entry) {
  await Match.create({
    roundId: round.id,
    entryId: entry.id,
    opponentEntryId: null,
    winner: 'player',
    wins: 2,
    losses: 0,
    draws: 0,
    original: true,
  })
}

export async function createCard(name: string, subtitle: string | null = null): Promise<Card> {
  return Card.create({
    cardUid: `small-${unique()}`,
    set: 'SML',
    number: String(seq),
    name,
    subtitle,
    key: cardKey(name, subtitle),
    nameKey: cardKey(name),
    type: 'Unit',
    aspects: [],
    arenas: [],
    traits: [],
    keywords: [],
    text: null,
    cost: 2,
    isUnique: false,
    rarity: 'Rare',
    frontArt: 'https://example.org/front.png',
    backArt: null,
    mainSet: true,
    setName: 'Small Field',
    variantType: 'Standard',
  })
}

export async function lists(entry: Entry, card: Card, quantity = 3) {
  await DeckCard.create({
    entryId: entry.id,
    cardId: card.id,
    name: card.name,
    quantity,
    zone: 'main',
  })
}

export type Filter = { field: string; operator: string; value: string | string[] }

export function scopeOf(country: string, ...filters: Filter[]) {
  return JSON.stringify({
    filters: [{ field: 'country', operator: 'eq', value: country }, ...filters],
    sort: [],
  })
}
