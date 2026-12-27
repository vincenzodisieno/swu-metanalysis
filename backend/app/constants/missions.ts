import type { IsoDate } from '#constants/weeks'

/**
 * Which part of the site is worth showing to a reader next, from what they have used so far.
 *
 * Pure rules over what the reader's own browser remembers: it never reaches the server, which
 * keeps nothing about anybody from one day to the next.
 */
export type MissionKey =
  | 'claim'
  | 'prepare'
  | 'follow'
  | 'check_list'
  | 'deck'
  | 'filter'
  | 'matchups'
  | 'trend'
  | 'where'
  | 'collection'
  | 'explore'

/** Something done on a page, as opposed to the page being opened. */
export type Use = 'filter' | 'deck_check' | 'explore' | 'field' | 'follow' | 'claim' | 'collection'

export type SeenDeck = { leader: string; base: string }
export type SeenPlayer = { id: number; name: string }
type Counted<Subject> = Subject & { times: number }

type Answer = {
  state: 'proposed' | 'skipped' | 'done'
  /** The days it was proposed on: nobody is asked the same thing for ever. */
  days: number
  lastDay: IsoDate
}

/** What the browser remembers. */
export type Habits = {
  /** The days the site was opened on. */
  days: number
  lastDay: IsoDate | null
  /** Times each page was opened, by its route: "/meta/[leader]/[base]". */
  opened: Record<string, number>
  used: Partial<Record<Use, number>>
  decks: Counted<SeenDeck>[]
  players: Counted<SeenPlayer>[]
  missions: Partial<Record<MissionKey, Answer>>
  skippedInARow: number
  /** Nothing is proposed before this day. */
  quietUntil: IsoDate | null
  isOff: boolean
  /** Left to try, for whoever runs the site: one after the other, and no answer is kept. */
  toTry: MissionKey[]
}

type Mission = {
  key: MissionKey
  /** Whoever has used it already has nothing to learn from it. */
  isKnown: (habits: Habits) => boolean
  /** Whether what the reader does says it would help them now. */
  wouldHelp: (habits: Habits) => boolean
  /** What says it was done. Without one it is a page to look at, and the reader says so. */
  doneBy?: Use
}

const DECK_PAGE = '/meta/[leader]/[base]'

/** The one about the reader themselves first, then from the most used pages to the least. */
export const MISSIONS: readonly Mission[] = [
  {
    key: 'claim',
    isKnown: (habits) => hasUsed(habits, 'claim'),
    wouldHelp: (habits) => timesOf(favouritePlayer(habits)) >= 2,
    doneBy: 'claim',
  },
  {
    key: 'prepare',
    isKnown: (habits) => hasUsed(habits, 'field') || opened(habits, '/meta/prepare') >= 2,
    wouldHelp: (habits) => timesOf(favouriteDeck(habits)) >= 2,
    doneBy: 'field',
  },
  {
    key: 'deck',
    isKnown: (habits) => opened(habits, DECK_PAGE) > 0,
    wouldHelp: (habits) => opened(habits, '/') + opened(habits, '/meta') >= 3,
  },
  {
    key: 'check_list',
    isKnown: (habits) => hasUsed(habits, 'deck_check'),
    wouldHelp: (habits) => opened(habits, DECK_PAGE) + opened(habits, '/entries/[id]') >= 4,
    doneBy: 'deck_check',
  },
  {
    key: 'filter',
    isKnown: (habits) => hasUsed(habits, 'filter'),
    wouldHelp: (habits) => pagesOpened(habits) >= 8,
    doneBy: 'filter',
  },
  {
    key: 'follow',
    isKnown: (habits) => hasUsed(habits, 'follow'),
    wouldHelp: (habits) => timesOf(favouriteDeck(habits)) >= 4,
    doneBy: 'follow',
  },
  {
    key: 'matchups',
    isKnown: (habits) => opened(habits, '/matchups') > 0,
    wouldHelp: (habits) => habits.decks.length >= 3,
  },
  {
    key: 'where',
    isKnown: (habits) => opened(habits, '/where') > 0,
    wouldHelp: (habits) =>
      opened(habits, '/tournaments') + opened(habits, '/tournaments/[id]') >= 3,
  },
  {
    key: 'collection',
    isKnown: (habits) => hasUsed(habits, 'collection'),
    wouldHelp: (habits) => opened(habits, '/cards') + opened(habits, '/cards/[id]') >= 4,
    doneBy: 'collection',
  },
  {
    key: 'trend',
    isKnown: (habits) => opened(habits, '/meta/trend') > 0,
    wouldHelp: (habits) => habits.days >= 4 && opened(habits, '/meta') >= 4,
  },
  {
    key: 'explore',
    isKnown: (habits) => hasUsed(habits, 'explore'),
    wouldHelp: (habits) => habits.days >= 6 && Object.keys(habits.opened).length >= 7,
    doneBy: 'explore',
  },
]

/** One at a time and only now and then. Null when there is nothing worth saying today. */
export function missionFor(habits: Habits, today: IsoDate): MissionKey | null {
  if (habits.toTry.length > 0) return habits.toTry[0]
  if (habits.isOff || habits.days < FIRST_ON_DAY) return null
  if (habits.quietUntil && today < habits.quietUntil) return null
  if (wasToldOn(habits, today)) return null

  const next = MISSIONS.find(
    (mission) =>
      !isOver(habits.missions[mission.key]) && !mission.isKnown(habits) && mission.wouldHelp(habits)
  )
  return next?.key ?? null
}

/** Learnt with a mission or on their own: it is the same to whoever looks at the list. */
export const isLearnt = (habits: Habits, key: MissionKey): boolean =>
  habits.missions[key]?.state === 'done' || missionOf(key).isKnown(habits)

export const missionOf = (key: MissionKey): Mission =>
  MISSIONS.find((mission) => mission.key === key)!

export const newHabits = (): Habits => ({
  days: 0,
  lastDay: null,
  opened: {},
  used: {},
  decks: [],
  players: [],
  missions: {},
  skippedInARow: 0,
  quietUntil: null,
  isOff: false,
  toTry: [],
})

/** Every mission in a row, whatever was used, skipped or done before. */
export const withAllToTry = (habits: Habits): Habits => ({
  ...habits,
  toTry: MISSIONS.map((mission) => mission.key),
})

export const isOnTrial = (habits: Habits, key: MissionKey) => habits.toTry.includes(key)

const withTried = (habits: Habits, key: MissionKey): Habits => ({
  ...habits,
  toTry: habits.toTry.filter((other) => other !== key),
})

export function withPage(habits: Habits, route: string, today: IsoDate): Habits {
  return {
    ...habits,
    days: habits.lastDay === today ? habits.days : habits.days + 1,
    lastDay: today,
    opened: { ...habits.opened, [route]: opened(habits, route) + 1 },
  }
}

export const withUse = (habits: Habits, use: Use): Habits => ({
  ...habits,
  used: { ...habits.used, [use]: (habits.used[use] ?? 0) + 1 },
})

export const withDeck = (habits: Habits, { leader, base }: SeenDeck): Habits => ({
  ...habits,
  decks: counted(
    habits.decks,
    { leader, base },
    (deck) => deck.leader === leader && deck.base === base
  ),
})

export const withPlayer = (habits: Habits, { id, name }: SeenPlayer): Habits => ({
  ...habits,
  players: counted(habits.players, { id, name }, (player) => player.id === id),
})

/** Left unanswered on two days, it has been answered. */
export function withProposal(habits: Habits, key: MissionKey, today: IsoDate): Habits {
  if (isOnTrial(habits, key)) return habits
  const before = habits.missions[key]
  if ((before?.days ?? 0) >= DAYS_PROPOSED) return withSkip(habits, key, today)
  return withAnswer(habits, key, { state: 'proposed', days: (before?.days ?? 0) + 1, today })
}

export const withStart = (habits: Habits): Habits => ({ ...habits, skippedInARow: 0 })

export function withDone(habits: Habits, key: MissionKey, today: IsoDate): Habits {
  if (isOnTrial(habits, key)) return withTried(habits, key)
  const days = habits.missions[key]?.days ?? 0
  return {
    ...withAnswer(habits, key, { state: 'done', days, today }),
    skippedInARow: 0,
    quietUntil: daysAfter(today, REST_AFTER_ONE_DONE),
  }
}

/** It does not come back, and whoever skips one after another is left alone for a while. */
export function withSkip(habits: Habits, key: MissionKey, today: IsoDate): Habits {
  if (isOnTrial(habits, key)) return withTried(habits, key)
  const skippedInARow = habits.skippedInARow + 1
  const rest = skippedInARow >= SKIPS_THAT_SAY_NO ? REST_AFTER_A_NO : REST_AFTER_A_SKIP
  const days = habits.missions[key]?.days ?? 0
  return {
    ...withAnswer(habits, key, { state: 'skipped', days, today }),
    skippedInARow: skippedInARow % SKIPS_THAT_SAY_NO,
    quietUntil: daysAfter(today, rest),
  }
}

export const favouriteDeck = ({ decks }: Habits) => mostSeen(decks)

export const favouritePlayer = ({ players }: Habits) => mostSeen(players)

function withAnswer(
  habits: Habits,
  key: MissionKey,
  { state, days, today }: { state: Answer['state']; days: number; today: IsoDate }
): Habits {
  return { ...habits, missions: { ...habits.missions, [key]: { state, days, lastDay: today } } }
}

/** The last one opened first, and only so many: a browser is not an archive. */
function counted<Subject>(
  known: Counted<Subject>[],
  subject: Subject,
  isSame: (other: Subject) => boolean
): Counted<Subject>[] {
  const times = (known.find(isSame)?.times ?? 0) + 1
  const others = known.filter((other) => !isSame(other))
  return [{ ...subject, times }, ...others].slice(0, SUBJECTS_KEPT)
}

function mostSeen<Subject>(subjects: Counted<Subject>[]): Counted<Subject> | null {
  let most: Counted<Subject> | null = null
  for (const subject of subjects) {
    if (subject.times > (most?.times ?? 0)) most = subject
  }
  return most
}

const timesOf = (subject: { times: number } | null) => subject?.times ?? 0

const hasUsed = (habits: Habits, use: Use) => (habits.used[use] ?? 0) > 0

const opened = (habits: Habits, route: string) => habits.opened[route] ?? 0

const pagesOpened = (habits: Habits) =>
  Object.values(habits.opened).reduce((sum, times) => sum + times, 0)

const wasToldOn = (habits: Habits, today: IsoDate) =>
  Object.values(habits.missions).some((answer) => answer.lastDay === today)

const isOver = (answer?: Answer) => answer?.state === 'skipped' || answer?.state === 'done'

function daysAfter(day: IsoDate, days: number): IsoDate {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The first visit is for looking around: there is nothing to go by yet. */
const FIRST_ON_DAY = 2
const DAYS_PROPOSED = 2
const REST_AFTER_ONE_DONE = 2
const REST_AFTER_A_SKIP = 4
const SKIPS_THAT_SAY_NO = 3
const REST_AFTER_A_NO = 30
const SUBJECTS_KEPT = 20
