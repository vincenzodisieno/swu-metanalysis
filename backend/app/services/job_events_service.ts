import pg from 'pg'
import db from '@adonisjs/lucid/services/db'
import transmit from '@adonisjs/transmit/services/main'
import env from '#start/env'

const CHANNEL = 'job_events'

export type JobEvent = {
  jobId: string
  jobName?: string
  status?: string
  progress?: number
  message?: string
  error?: string | null
}

class JobEventsService {
  #listener?: pg.Client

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

    client.on('notification', (message) => {
      if (!message.payload) return
      try {
        transmit.broadcast('jobs', JSON.parse(message.payload))
      } catch (error) {
        console.error('job-events broadcast failed:', error)
      }
    })
    client.on('error', (error) => console.error('job-events listener error:', error))

    await client.connect()
    await client.query(`LISTEN ${CHANNEL}`)
    this.#listener = client
  }
}

export default new JobEventsService()
