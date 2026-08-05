import env from '#start/env'
import { defineConfig, drivers } from '@adonisjs/queue'

export default defineConfig({
  default: env.get('QUEUE_DRIVER', 'database'),

  adapters: {
    database: drivers.database({
      connectionName: 'pg',
    }),
    sync: drivers.sync(),
  },

  worker: {
    concurrency: 5,
    idleDelay: '2s',
  },

  // tests/ carries a do-nothing job for the job_runs suite to dispatch. The
  // queue resolves job classes by scanning these globs, so a job outside them
  // is unresolvable; the directory is not part of a production build, so the
  // glob simply matches nothing there.
  locations: ['./app/jobs/**/*.{ts,js}', './tests/**/*_job.{ts,js}'],
})
