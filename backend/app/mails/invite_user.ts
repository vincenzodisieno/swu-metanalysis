import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'
import { validUntil } from '#mails/templates/expiry'
import { siteLanguage, type SiteLanguage } from '#services/site_url'

/**
 * The mail a new account is created with.
 *
 * Nobody is ever sent a password: an administrator creating an account never
 * learns one, and the recipient chooses their own on a page that never had to
 * carry a temporary secret through an inbox.
 */
export default class InviteUser extends BaseMail {
  subject: string

  #content: MailContent

  constructor(
    private user: User,
    link: string,
    issued: IssuedToken,
    invitedBy: string | null
  ) {
    super()

    const language = siteLanguage(issued.locale)
    const appName = env.get('MAIL_FROM_NAME', 'metanalysis')
    const texts = TEXTS[language]

    this.subject = texts.subject(appName)
    this.#content = {
      language,
      heading: texts.heading(appName),
      paragraphs: [texts.opening(appName, invitedBy), texts.password],
      action: { label: texts.action, url: link },
      footer: [texts.address(user.email), texts.expiry(validUntil(issued)), texts.unexpected],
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
  heading: (appName: string) => string
  opening: (appName: string, invitedBy: string | null) => string
  password: string
  action: string
  address: (email: string) => string
  expiry: (until: string) => string
  unexpected: string
}

const TEXTS: Record<SiteLanguage, Texts> = {
  it: {
    subject: (appName) => `Il tuo accesso a ${appName}`,
    heading: (appName) => `Benvenuto su ${appName}`,
    opening: (appName, invitedBy) =>
      invitedBy
        ? `${invitedBy} ha creato un account per te su ${appName}.`
        : `È stato creato un account per te su ${appName}.`,
    password:
      'Per entrare devi solo scegliere la tua password. Nessuno la conosce e nessuno può leggerla: non è stata generata per te.',
    action: 'Scegli la password',
    address: (email) => `L'indirizzo con cui accederai è ${email}.`,
    expiry: (until) => `Il link vale fino al ${until}; dopo si richiede un nuovo invito.`,
    unexpected: 'Se non aspettavi questo messaggio, ignoralo: senza il link non succede nulla.',
  },
  en: {
    subject: (appName) => `Your access to ${appName}`,
    heading: (appName) => `Welcome to ${appName}`,
    opening: (appName, invitedBy) =>
      invitedBy
        ? `${invitedBy} created an account for you on ${appName}.`
        : `An account was created for you on ${appName}.`,
    password:
      'To get in you only have to choose your password. Nobody knows it and nobody can read it: none was generated for you.',
    action: 'Choose your password',
    address: (email) => `The address you will sign in with is ${email}.`,
    expiry: (until) => `The link works until ${until}; after that, ask for a new invitation.`,
    unexpected:
      'If you were not expecting this message, ignore it: without the link nothing happens.',
  },
}
