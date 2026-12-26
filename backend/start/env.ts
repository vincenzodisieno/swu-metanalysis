import { readFileSync } from 'node:fs'
import { Env } from '@adonisjs/core/env'

/**
 * Reads `X` from the file named by `X_FILE`, before anything validates the
 * environment.
 *
 * This is how a secret reaches the app without ever being an environment
 * variable. A Docker secret arrives as a file under `/run/secrets`, and only the
 * path is put in the environment: the value itself never appears in
 * `docker service inspect`, is not inherited by child processes, and does not
 * turn up in a crash report that dumps `process.env`. The stack sets
 * `APP_KEY_FILE=/run/secrets/app_key` and everything downstream still reads
 * `env.get('APP_KEY')`.
 *
 * A file that cannot be read throws rather than being skipped. A missing secret
 * that lets the process start is a process that fails later, somewhere unrelated,
 * with an error about the wrong thing.
 *
 * Only the real environment is considered, not `.env` - this runs before Adonis
 * loads that file. In development the plain variables are used and none of this
 * applies, which is the intent: `_FILE` exists for orchestrators.
 */
for (const [key, path] of Object.entries(process.env)) {
  if (!key.endsWith('_FILE') || !path) continue

  const name = key.slice(0, -'_FILE'.length)
  if (name === '') continue

  try {
    // Only a trailing newline is stripped, not all whitespace: `docker secret
    // create` from a file usually leaves one, while a password is allowed to end
    // in a space and trimming it would produce a wrong value that looks right.
    process.env[name] = readFileSync(path, 'utf-8').replace(/\r?\n$/, '')
  } catch (error) {
    throw new Error(
      `${key} points at ${path}, which could not be read: ${
        error instanceof Error ? error.message : error
      }`
    )
  }
}

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),

  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string.optional(),
  DB_DATABASE: Env.schema.string(),
  /** Milliseconds; unset means Postgres's own default, which is no limit. */
  DB_IDLE_IN_TRANSACTION_TIMEOUT: Env.schema.number.optional(),
  /** How this process's sessions are labelled in pg_stat_activity. */
  DB_APPLICATION_NAME: Env.schema.string.optional(),

  QUEUE_DRIVER: Env.schema.enum(['redis', 'database', 'sync'] as const),

  LIMITER_STORE: Env.schema.enum(['database', 'memory'] as const),

  ADMIN_EMAIL: Env.schema.string(),
  ADMIN_PASSWORD: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Release announcements
  |----------------------------------------------------------
  |
  | Optional, and the announcement is skipped when it is missing: a fork, a
  | developer machine and the first deploy before the URL is in the store all
  | have to publish a release without a channel to post it in.
  */
  DISCORD_RELEASE_WEBHOOK_URL: Env.schema.string.optional({ format: 'url', tld: false }),
  /*
   * A channel of its own for the weekly report, because it is a different
   * audience: releases are for the handful of people who care that the software
   * changed, the report is for everyone who plays. Left unset, Monday passes in
   * silence rather than in the wrong room.
   */
  DISCORD_WEEKLY_WEBHOOK_URL: Env.schema.string.optional({ format: 'url', tld: false }),
  /*
   * Where a failed job is reported, which is nobody's channel but the people
   * who run the import: a scraper that stopped finding tournaments looks, from
   * every public page, exactly like a quiet week. Unset, failures stay on the
   * jobs page and nothing is posted.
   */
  DISCORD_ADMIN_WEBHOOK_URL: Env.schema.string.optional({ format: 'url', tld: false }),
  /*
   * The bot that answers /meta, /deck and /matchup. The first two are public - Discord
   * shows them to anybody - and without the key the endpoint does not exist. The token is
   * read by `discord:register` alone and is never part of a deploy.
   */
  DISCORD_PUBLIC_KEY: Env.schema.string.optional(),
  DISCORD_APPLICATION_ID: Env.schema.string.optional(),
  DISCORD_BOT_TOKEN: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | Outgoing mail
  |----------------------------------------------------------
  |
  | All optional: the app has to boot on a machine with no relay, and an
  | invitation that cannot be sent is a runtime failure with a clear message,
  | not a reason for the whole process to refuse to start.
  */
  SMTP_HOST: Env.schema.string.optional({ format: 'host' }),
  SMTP_PORT: Env.schema.number.optional(),
  SMTP_SECURE: Env.schema.boolean.optional(),
  SMTP_USERNAME: Env.schema.string.optional(),
  SMTP_PASSWORD: Env.schema.string.optional(),
  MAIL_FROM_ADDRESS: Env.schema.string.optional(),
  MAIL_SIGNATURE: Env.schema.string.optional(),
  MAIL_FROM_NAME: Env.schema.string.optional(),

  /** Where an invitation link points; the API and the site are not the same host. */
  FRONTEND_URL: Env.schema.string.optional({ format: 'url', tld: false }),

  PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: Env.schema.string.optional(),
})
