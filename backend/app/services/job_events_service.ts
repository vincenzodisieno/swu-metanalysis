import pg from 'pg'
import db from '@adonisjs/lucid/services/db'
import transmit from '@adonisjs/transmit/services/main'
import env from '#start/env'
import cacheRefresher from '#services/cache_refresher_service'

const CHANNEL = 'job_events'
const RECONNECT_MS = 5000

/** The jobs that only send something: the pages are the same after as before. */
const WRITES_NOTHING_PUBLIC = new Set([
  'AnnounceWeeklyReport',
  'SendSiteReport',
  'SendWeeklyDigest',
])

export type JobEvent = {
  jobId: string
  jobName?: string
  status?: string
  progress?: number
  message?: string
  error?: string | null
  userId?: number | null
}

// Both null and undefined mean "not addressed to a user"; userId is optional,
// so a plain !== null check would broadcast to a channel named jobs/undefined.
const channelFor = (event: JobEvent) =>
  event.userId === null || event.userId === undefined ? 'jobs' : `jobs/${event.userId}`

class JobEventsService {
  #listener?: pg.Client
  #retry?: NodeJS.Timeout

  async publish(event: JobEvent) {
    try {
      await db.rawQuery('select pg_notify(?, ?)', [CHANNEL, JSON.stringify(event)])
    } catch (error) {
      console.error('job-events publish failed:', error)
    }
  }

  async startListener() {
    if (this.#listener) return

    const client = new pg.Client({
      host: env.get('DB_HOST'),
      port: Number(env.get('DB_PORT')),
      user: env.get('DB_USER'),
      password: env.get('DB_PASSWORD'),
      database: env.get('DB_DATABASE'),
    })

    client.on('notification', (message) => this.#relay(message.payload))
    client.on('error', (error) => console.error('job-events listener error:', error))
    client.on('end', () => this.#listenAgainSoon(client))

    await client.connect()
    await client.query(`LISTEN ${CHANNEL}`)
    this.#listener = client

    // An import that ended while no connection was listening went unheard. On the
    // first start the cache is empty, and this fills it.
    cacheRefresher.refreshAll()
  }

  /**
   * Postgres can restart on its own while the API stays up: a deploy that changes
   * only the database, a reboot of its node. The connection ends with it, and
   * without a new one the job toasts would stop and imports would stop emptying
   * the response cache until the API restarted too.
   */
  #listenAgainSoon(ended: pg.Client) {
    if (this.#listener === ended) this.#listener = undefined
    // A failed attempt both ends its connection and rejects; one retry is enough.
    if (this.#retry) return

    this.#retry = setTimeout(() => {
      this.#retry = undefined
      this.startListener().catch((error) => {
        console.error('job-events listener could not reconnect:', error)
        this.#listenAgainSoon(ended)
      })
    }, RECONNECT_MS)
    this.#retry.unref()
  }

  #relay(payload: string | undefined) {
    if (!payload) return
    try {
      const event = JSON.parse(payload) as JobEvent
      // Imports run in the worker, and this is where the web process hears they
      // ended. A failed one counts too: it commits one tournament at a time, so
      // it may have changed data before it broke.
      const ended = event.status === 'completed' || event.status === 'failed'
      if (ended && !WRITES_NOTHING_PUBLIC.has(event.jobName ?? '')) cacheRefresher.refreshAll()
      transmit.broadcast(channelFor(event), event)
    } catch (error) {
      console.error('job-events broadcast failed:', error)
    }
  }
}

export default new JobEventsService()
