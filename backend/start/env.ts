import { Env } from '@adonisjs/core/env'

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

  QUEUE_DRIVER: Env.schema.enum(['redis', 'database', 'sync'] as const),

  LIMITER_STORE: Env.schema.enum(['database', 'memory'] as const),

  ADMIN_EMAIL: Env.schema.string(),
  ADMIN_PASSWORD: Env.schema.string(),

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
  MAIL_FROM_NAME: Env.schema.string.optional(),

  /** Where an invitation link points; the API and the site are not the same host. */
  FRONTEND_URL: Env.schema.string.optional({ format: 'url', tld: false }),

  PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: Env.schema.string.optional(),
})
