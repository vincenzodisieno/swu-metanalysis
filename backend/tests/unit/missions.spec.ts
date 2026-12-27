import { test } from '@japa/runner'
import {
  favouriteDeck,
  isLearnt,
  missionFor,
  newHabits,
  MISSIONS,
  withAllToTry,
  withDeck,
  withDone,
  withPage,
  withPlayer,
  withProposal,
  withSkip,
  withStart,
  withUse,
  type Habits,
} from '#constants/missions'

const DECK_PAGE = '/meta/[leader]/[base]'
const VADER = { leader: 'Darth Vader', base: 'Aggression' }
const LUKE = { leader: 'Luke Skywalker', base: 'Vigilance' }

function open(habits: Habits, day: string, ...routes: string[]): Habits {
  for (const route of routes) habits = withPage(habits, route, day)
  return habits
}

/** Two days on the standings, and never a deck opened: the deck's own page would help. */
function onTheStandings(): Habits {
  const firstDay = open(newHabits(), '2026-12-01', '/', '/meta', '/meta')
  return open(firstDay, '2026-12-02', '/')
}

test.group('Missions', () => {
  test('says nothing on the first day, whatever was opened', ({ assert }) => {
    const habits = open(newHabits(), '2026-12-01', '/', '/meta', '/meta', '/meta')
    assert.isNull(missionFor(habits, '2026-12-01'))
  })

  test('proposes what the reader has not used yet', ({ assert }) => {
    assert.equal(missionFor(onTheStandings(), '2026-12-02'), 'deck')
  })

  test('never proposes what has been used already', ({ assert }) => {
    const habits = open(onTheStandings(), '2026-12-02', DECK_PAGE)
    assert.isNull(missionFor(habits, '2026-12-02'))
    assert.isTrue(isLearnt(habits, 'deck'))
  })

  test('one a day, and the one left unanswered comes back once', ({ assert }) => {
    let habits = withProposal(onTheStandings(), 'deck', '2026-12-02')
    assert.isNull(missionFor(habits, '2026-12-02'))
    assert.equal(missionFor(habits, '2026-12-03'), 'deck')

    habits = withProposal(habits, 'deck', '2026-12-03')
    habits = withProposal(habits, 'deck', '2026-12-04')
    assert.equal(habits.missions.deck?.state, 'skipped')
  })

  test('a skipped one stays away, and so do the others for a few days', ({ assert }) => {
    let habits = withSkip(onTheStandings(), 'deck', '2026-12-02')
    habits = withDeck(withDeck(habits, VADER), VADER)
    assert.isNull(missionFor(habits, '2026-12-05'))
    assert.equal(missionFor(habits, '2026-12-06'), 'prepare')
  })

  test('three skipped in a row buy a month of quiet', ({ assert }) => {
    let habits = withDeck(withDeck(onTheStandings(), VADER), VADER)
    for (const key of ['deck', 'filter', 'trend'] as const) {
      habits = withSkip(habits, key, '2026-12-02')
    }
    assert.isNull(missionFor(habits, '2026-12-31'))
    assert.equal(missionFor(habits, '2027-01-01'), 'prepare')
  })

  test('taking one up starts the count of the skipped over', ({ assert }) => {
    let habits = withDeck(withDeck(onTheStandings(), VADER), VADER)
    habits = withSkip(habits, 'deck', '2026-12-02')
    habits = withSkip(habits, 'filter', '2026-12-02')
    habits = withSkip(withStart(habits), 'trend', '2026-12-02')
    assert.equal(missionFor(habits, '2026-12-06'), 'prepare')
  })

  test('one done is not proposed again, and the next waits two days', ({ assert }) => {
    let habits = withDone(onTheStandings(), 'deck', '2026-12-02')
    habits = withDeck(withDeck(habits, VADER), VADER)
    assert.isNull(missionFor(habits, '2026-12-03'))
    assert.equal(missionFor(habits, '2026-12-04'), 'prepare')
  })

  test('the reader comes first: a player opened twice may be them', ({ assert }) => {
    let habits = withDeck(withDeck(onTheStandings(), VADER), VADER)
    habits = withPlayer(withPlayer(habits, { id: 7, name: 'Ada' }), { id: 7, name: 'Ada' })
    assert.equal(missionFor(habits, '2026-12-02'), 'claim')
    assert.equal(missionFor(withUse(habits, 'claim'), '2026-12-02'), 'prepare')
  })

  test('says nothing to whoever turned them off', ({ assert }) => {
    assert.isNull(missionFor({ ...onTheStandings(), isOff: true }, '2026-12-02'))
  })

  test('whoever tries them all gets each one once, and keeps no answer', ({ assert }) => {
    const before = withSkip(open(newHabits(), '2026-12-01', DECK_PAGE), 'filter', '2026-12-01')
    let habits = withAllToTry({ ...before, isOff: true })

    const seen: string[] = []
    for (let key = missionFor(habits, '2026-12-01'); key;) {
      seen.push(key)
      const proposed = withProposal(habits, key, '2026-12-01')
      const close = seen.length % 2 === 0 ? withDone : withSkip
      habits = close(proposed, key, '2026-12-01')
      key = missionFor(habits, '2026-12-01')
    }

    assert.deepEqual(
      seen,
      MISSIONS.map((mission) => mission.key)
    )
    assert.deepEqual(habits, { ...before, isOff: true })
  })

  test('the favourite deck is the one opened most, the latest between equals', ({ assert }) => {
    let habits = withDeck(withDeck(withDeck(newHabits(), VADER), VADER), LUKE)
    assert.include(favouriteDeck(habits), VADER)
    habits = withDeck(habits, LUKE)
    assert.include(favouriteDeck(habits), LUKE)
    assert.isNull(favouriteDeck(newHabits()))
  })

  test('a day is counted once, however many pages are opened', ({ assert }) => {
    const habits = open(newHabits(), '2026-12-01', '/', '/meta', '/cards')
    assert.equal(habits.days, 1)
    assert.equal(open(habits, '2026-12-05', '/').days, 2)
  })
})
