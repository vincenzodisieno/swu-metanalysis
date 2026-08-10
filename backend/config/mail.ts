import env from '#start/env'
import { defineConfig, transports } from '@adonisjs/mail'

/**
 * SMTP only, deliberately.
 *
 * Every provider worth using - Brevo, Resend, Postmark, a mailbox on the
 * app's own domain - speaks it, so the choice of provider stays a matter of
 * four environment variables rather than a code change and a second SDK.
 */
const mailConfig = defineConfig({
  default: 'smtp',

  from: {
    address: env.get('MAIL_FROM_ADDRESS', 'no-reply@localhost'),
    name: env.get('MAIL_FROM_NAME', 'metanalysis'),
  },

  mailers: {
    smtp: transports.smtp({
      host: env.get('SMTP_HOST', 'localhost'),
      port: env.get('SMTP_PORT', 587),
      secure: env.get('SMTP_SECURE', false),
      // A relay on the same host takes no credentials, and an empty user is
      // not the same as no auth block - nodemailer would offer LOGIN with a
      // blank username and be refused.
      ...(env.get('SMTP_USERNAME')
        ? {
            auth: {
              type: 'login' as const,
              user: env.get('SMTP_USERNAME')!,
              pass: env.get('SMTP_PASSWORD', ''),
            },
          }
        : {}),
    }),
  },
})

export default mailConfig

declare module '@adonisjs/mail/types' {
  export interface MailersList extends InferMailers<typeof mailConfig> {}
}
