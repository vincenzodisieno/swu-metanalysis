import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import FollowPlayerNames from '#jobs/follow_player_names'
import JobRun from '#models/job_run'
import Player from '#models/player'
import Tournament from '#models/tournament'
import type { MeleeNames } from '#managers/player_names'

/** Melee, which never answers about some tournaments and some people. */
class Melee implements MeleeNames {
  asked: string[] = []
  constructor(private readonly silentAbout: RegExp) {}

  standingsNow = async (link: string) => {
    this.answer(link)
    return []
  }

  eventsOf = async (username: string) => {
    this.answer(username)
    return new Set<number>()
  }

  private answer(what: string) {
    this.asked.push(what)
    if (this.silentAbout.test(what)) throw new Error('HTTP 500')
  }
}

let nights = 0

/** One run of the job, and what it asked melee about. */
async function night(silentAbout: RegExp): Promise<string[]> {
  const melee = new Melee(silentAbout)
  class Night extends FollowPlayerNames {
    protected melee() {
      return melee
    }
  }

  const jobId = `test-night-${++nights}`
  const job = new Night()
  job.$hydrate(
    { past: 'yes' },
    {
      jobId,
      name: 'FollowPlayerNames',
      attempt: 1,
      queue: 'default',
      priority: 5,
      acquiredAt: new Date(),
      stalledCount: 0,
    }
  )
  await job.execute()

  const run = await JobRun.findByOrFail('jobId', jobId)
  if (run.status !== 'completed') throw new Error(`The run is ${run.status}`)
  return melee.asked
}

/** From the largest, as the job would read them. */
async function tournaments(names: string[]): Promise<void> {
  for (const [index, name] of names.entries()) {
    await Tournament.create({
      type: 'Planetary Qualifier',
      players: 9_000 - index,
      set: 'ASH',
      date: DateTime.fromISO('2026-06-01'),
      location: 'Test',
      country: 'Italy',
      structure: '',
      meleeLink: name,
      format: 'Premier',
      finished: true,
    })
  }
}

test.group('The nights of the players who changed name', (group) => {
  // Whatever the development database holds is out of the way, until the test is rolled back.
  group.each.setup(async () => {
    await db.from('tournaments').update({ names_read_at: new Date() })
    await db.from('players').update({ checked_at: new Date() })
  })

  test('tournaments that never answer do not keep the others from being read', async ({
    assert,
  }) => {
    const broken = ['broken 1', 'broken 2', 'broken 3', 'broken 4', 'broken 5']
    await tournaments([...broken, 'good 1', 'good 2'])

    assert.deepEqual(await night(/broken/), broken)
    // The night after starts from the others, and then tries again.
    assert.deepEqual(await night(/broken/), ['good 1', 'good 2', ...broken])
    assert.deepEqual(await night(/broken/), broken)

    // Melee has put the third right: it is read, and asked about no more.
    await night(/broken [1245]/)
    assert.notInclude(await night(/broken/), 'broken 3')
  })

  test('names that never answer come after the tournaments, too', async ({ assert }) => {
    const broken = ['broken 5', 'broken 4', 'broken 3', 'broken 2', 'broken 1']
    for (const name of [...broken].reverse()) await Player.create({ name })
    await tournaments(['good 1'])

    assert.deepEqual(await night(/broken/), broken)
    await Player.create({ name: 'somebody new' })
    assert.deepEqual(await night(/broken/), ['somebody new', 'good 1', ...broken])
  })

  test('with more of them than one night bears, each has its turn', async ({ assert }) => {
    const broken = [1, 2, 3, 4, 5, 6, 7].map((number) => `broken ${number}`)
    await tournaments(broken)

    const turn = (...numbers: number[]) => numbers.map((number) => broken[number - 1])

    assert.deepEqual(await night(/broken/), turn(1, 2, 3, 4, 5))
    assert.deepEqual(await night(/broken/), turn(6, 7, 1, 2, 3))
    assert.deepEqual(await night(/broken/), turn(4, 5, 6, 7, 1))
  })
})
