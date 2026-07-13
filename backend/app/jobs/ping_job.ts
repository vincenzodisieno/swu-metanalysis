import BaseJob from '#jobs/base_job'
import type { JobOptions } from '@adonisjs/queue/types'

interface PingJobPayload {
  message: string
}

export default class PingJob extends BaseJob<PingJobPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 3,
  }

  async perform() {
    console.log('PingJob:', this.payload.message)
  }
}
