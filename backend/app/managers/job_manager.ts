import { createHash, randomUUID } from 'node:crypto'
import { Schedule } from '@adonisjs/queue'
import app from '@adonisjs/core/services/app'
import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import { JOB_DEFINITIONS, findJobDefinition, type JobDefinition } from '#jobs/registry'
import JobRun from '#models/job_run'
import { IMPORT_MELEE_KEY } from '#constants/jobs'
import { SCHEDULES } from '#constants/schedules'
import jobEvents from '#services/job_events_service'

export default class JobManager {
  definitions() {
    return JOB_DEFINITIONS.map(({ key, label, fields }) => ({ key, label, fields }))
  }

  private require(key: string): JobDefinition {
    const definition = findJobDefinition(key)
    if (!definition) {
      throw new Exception(`Unknown job "${key}"`, { status: 422, code: 'E_UNKNOWN_JOB' })
    }
    return definition
  }

  /**
   * Reads a set of tournaments from melee again.
   *
   * Here rather than on TournamentManager, and that is structural: the melee
   * import *is* a job, and a job imports the managers it uses - so a manager the
   * job depends on cannot depend on the registry in turn without leaving it
   * half-initialised at boot. Whatever dispatches jobs belongs with the rest of
   * the dispatching.
   *
   * One job, restricted to those events: the import walks days rather than
   * links, so the window is the span of what was asked for and the link filter
   * narrows it back to exactly those. Anything else in those days is left alone.
   */
  async reimportTournaments(
    tournaments: { date: DateTime; meleeLink: string }[],
    userId?: number | null
  ) {
    if (tournaments.length === 0) return null

    /*
     * One job per day, rather than one spanning the first event to the last.
     *
     * The import walks every day between its bounds, so a single job covering
     * two events six months apart searches a hundred and eighty empty
     * afternoons to reach them - and is refused outright past MAX_RANGE_DAYS,
     * which is what a shop with a spring and an autumn event ran into. A day at
     * a time each job asks for exactly the day it needs.
     */
    const byDay = new Map<string, string[]>()

    for (const tournament of tournaments) {
      const day = tournament.date.toISODate()
      if (!day) continue
      byDay.set(day, [...(byDay.get(day) ?? []), tournament.meleeLink])
    }

    const jobs: { jobId: string }[] = []

    for (const [day, links] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
      jobs.push(
        await this.dispatch(
          IMPORT_MELEE_KEY,
          { dateFrom: day, dateTo: day, targetMeleeLinks: links.join(',') },
          userId
        )
      )
    }

    return jobs.length > 0 ? jobs : null
  }

  /**
   * Onto the queue for real, except under test.
   *
   * The queue driver writes through its own connection, so the row it inserts
   * is not part of the transaction a test is rolled back with - it survives the
   * suite. And a worker running beside the suite, which is what `pnpm dev`
   * starts, then picks that row up and performs it: a functional test asserting
   * that a request queues a melee import ended up scraping melee, dozens of
   * times, against the live site.
   *
   * The job id is invented here because it is only an identifier, and the row
   * every test actually asserts on - `job_runs`, written below - is written
   * through Lucid and therefore rolls back with everything else.
   */
  private async enqueue(
    definition: JobDefinition,
    payload: Record<string, unknown>
  ): Promise<{ jobId: string }> {
    if (app.inTest) return { jobId: `test-${randomUUID()}` }
    return definition.job.dispatch(payload)
  }

  async dispatch(key: string, payload: Record<string, unknown>, userId?: number | null) {
    const definition = this.require(key)
    const { jobId } = await this.enqueue(definition, payload)

    const queue = (definition.job as { options?: { queue?: string } }).options?.queue ?? 'default'
    await JobRun.updateOrCreate(
      { jobId },
      {
        jobName: definition.label,
        queue,
        status: 'queued',
        userId: userId ?? null,
        payload,
        startedAt: DateTime.now(),
      }
    )

    await jobEvents.publish({ jobId, jobName: definition.label, status: 'queued', userId })
    return { jobId }
  }

  /**
   * The schedule id, which is what decides whether this is a new schedule or a
   * replacement.
   *
   * The queue defaults it to the job's own name, so a second schedule of the
   * same job silently overwrote the first - a daily import and a weekly catch-up
   * cannot both exist under one name, and the one saved last was the only one
   * that survived. A label makes the pair legible; without one the schedule's
   * own terms are enough to keep them apart.
   */
  private scheduleId(key: string, label: string | undefined, cron: string, timezone: string) {
    const slug = label
      ?.normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    if (slug) return `${key}:${slug}`
    return `${key}:${createHash('sha1').update(`${cron}|${timezone}`).digest('hex').slice(0, 8)}`
  }

  async schedule(
    key: string,
    cron: string,
    timezone: string | undefined,
    payload: Record<string, unknown>,
    label?: string
  ) {
    const definition = this.require(key)
    let builder = definition.job
      .schedule(payload)
      .id(this.scheduleId(key, label, cron, timezone ?? 'UTC'))
      .cron(cron)
    if (timezone) builder = builder.timezone(timezone)
    return builder
  }

  listSchedules() {
    return Schedule.list()
  }

  /**
   * Applies the schedules the repository declares.
   *
   * Idempotent by construction: the id of a schedule is `key:label`, so an
   * entry whose cron or payload changed here moves the one already there rather
   * than adding a second. Nothing is deleted unless `prune` is asked for, and
   * then only schedules whose key this app still knows - a schedule left behind
   * by a job that no longer exists is somebody's decision to make, not a
   * command's.
   */
  async syncSchedules(prune = false): Promise<{ applied: string[]; removed: string[] }> {
    const applied: string[] = []
    for (const entry of SCHEDULES) {
      await this.schedule(entry.key, entry.cron, entry.timezone, entry.payload ?? {}, entry.label)
      applied.push(this.scheduleId(entry.key, entry.label, entry.cron, entry.timezone))
    }

    if (!prune) return { applied, removed: [] }

    const declared = new Set(applied)
    const known = new Set(JOB_DEFINITIONS.map((definition) => definition.key))
    const removed: string[] = []

    for (const schedule of await Schedule.list()) {
      const id = String(schedule.id)
      if (declared.has(id)) continue
      // `key:label`, and the key is everything before the first colon.
      const key = id.split(':')[0]
      if (!known.has(key)) continue
      await schedule.delete()
      removed.push(id)
    }

    return { applied, removed }
  }

  async deleteSchedule(id: string) {
    const schedule = await Schedule.find(id)
    if (!schedule) return false
    await schedule.delete()
    return true
  }
}
