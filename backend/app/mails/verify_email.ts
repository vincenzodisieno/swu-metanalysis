import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'
import { validUntil } from '#mails/templates/expiry'
import { siteLanguage, type SiteLanguage } from '#services/site_url'

/**
 * The mail that turns a self-service signup into an account.
 *
 * Nothing is created on the far side of this link that was not created already:
 * the account exists and holds the password its owner chose. What the link
 * proves is that the address belongs to whoever typed it, which is the only
 * thing an open registration form cannot ask for.
 */
export default class VerifyEmail extends BaseMail {
  subject: string

  #content: MailContent

  constructor(
    private user: User,
    link: string,
    issued: IssuedToken
  ) {
    super()

    const language = siteLanguage(issued.locale)
    const appName = env.get('MAIL_FROM_NAME', 'metanalysis')
    const texts = TEXTS[language]

    this.subject = texts.subject(appName)
    this.#content = {
      language,
      heading: texts.heading,
      paragraphs: [texts.opening(appName)],
      action: { label: texts.action, url: link },
      footer: [texts.address(user.email), texts.expiry(validUntil(issued)), texts.notYou],
    }
  }

  prepare() {
    this.message
      .to(this.user.email)
      .html(renderMail(this.#content))
      .text(renderMailText(this.#content))
  }
}

type Texts = {
  subject: (appName: string) => string
  heading: string
  opening: (appName: string) => string
  action: string
  address: (email: string) => string
  expiry: (until: string) => string
  notYou: string
}

const TEXTS: Record<SiteLanguage, Texts> = {
  it: {
    subject: (appName) => `Conferma il tuo indirizzo su ${appName}`,
    heading: 'Ci siamo quasi',
    opening: (appName) =>
      `Qualcuno ha registrato un account su ${appName} con questo indirizzo. Se sei stato tu, confermalo e sei dentro.`,
    action: 'Conferma indirizzo',
    address: (email) => `L'indirizzo con cui accederai è ${email}.`,
    expiry: (until) =>
      `Il link vale fino al ${until}; dopo puoi chiederne un altro dalla pagina di accesso.`,
    notYou:
      'Se non ti sei registrato tu, ignora il messaggio: senza questa conferma nessuno entra con questo indirizzo.',
  },
  en: {
    subject: (appName) => `Confirm your address on ${appName}`,
    heading: 'Almost there',
    opening: (appName) =>
      `Somebody signed up on ${appName} with this address. If it was you, confirm it and you are in.`,
    action: 'Confirm address',
    address: (email) => `The address you will sign in with is ${email}.`,
    expiry: (until) =>
      `The link works until ${until}; after that you can ask for another from the sign-in page.`,
    notYou:
      'If it was not you, ignore this message: without this confirmation nobody gets in with this address.',
  },
}
