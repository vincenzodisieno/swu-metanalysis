import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

/*
 * Session settings node-postgres sends when it connects. They go in the
 * connection object, but Lucid's type for it names only the options Lucid itself
 * reads, so they are spread in from here rather than written inline.
 */
const postgresSession = {
  /*
   * Which service a session belongs to, in pg_stat_activity. Without it a dump
   * taken during an incident is a list of container addresses, and the container
   * that owned them is usually the one that has just been killed. Set per
   * service in infra/app/docker-stack.yml.
   */
  application_name: env.get('DB_APPLICATION_NAME', 'metanalysis'),
  /*
   * Unset unless the deployment asks, and in production only the API does. A
   * request's transaction is idle only when the request is stuck, and one that
   * sat there for minutes is what froze the API in September. The workers are
   * left without it: an import may legitimately hold a transaction open while it
   * waits on melee.
   */
  idle_in_transaction_session_timeout: env.get('DB_IDLE_IN_TRANSACTION_TIMEOUT'),
  /*
   * Postgres compiles a query it expects to be long, and it expects that of every
   * reading over the whole archive. Compiling took 0.4 seconds of each, more than the
   * reading itself: the matchup grid waited for it twice.
   */
  options: '-c jit=off',
}

const dbConfig = defineConfig({
  connection: 'pg',

  connections: {
    pg: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD'),
        database: env.get('DB_DATABASE'),
        ...postgresSession,
      },
      /*
       * Said out loud, because the default was what broke.
       *
       * Every job holds a connection for the whole of a transaction, and a
       * scrape's transaction lasts as long as one tournament takes to persist.
       * With several jobs at once the implicit pool of ten ran out, and what
       * the logs then showed was not "too few connections" but
       * `Timeout acquiring a connection` on unrelated work - including the
       * progress events, which is how the toasts froze. Postgres allows a
       * hundred; this leaves room for the web process, the worker and psql
       * side by side.
       */
      pool: {
        min: 1,
        max: 12,
        acquireTimeoutMillis: 60_000,
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      schemaGeneration: {
        enabled: true,
        rulesPaths: ['./database/schema_rules.js'],
      },
      debug: app.inDev,
    },
  },
})

export default dbConfig
