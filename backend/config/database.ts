import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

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
