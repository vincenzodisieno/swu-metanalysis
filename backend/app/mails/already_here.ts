import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'
import { validUntil } from '#mails/templates/expiry'
import { siteLanguage, siteUrl, type SiteLanguage } from '#services/site_url'

/**
 * What a signup sends to an address that already has an account.
 *
 * The form cannot say it, or anybody could try addresses and learn whose are here. Only
 * whoever reads the mailbox is told, together with the way back in.
 */
export default class AlreadyHere extends BaseMail {
  subject: string

  #content: MailContent

  constructor(
    private user: User,
    link: string,
    issued: IssuedToken
  ) {
    super()

    const language = siteLanguage(issued.locale)
    const appName = env.get('MAIL_FROM_NAME', 'Starflash')
    const texts = TEXTS[language]

    this.subject = texts.subject(appName)
    this.#content = {
      language,
      heading: texts.heading,
      paragraphs: [
        texts.opening(appName, user.email),
        texts.remembers(siteUrl('/login', issued.locale)),
        texts.forgot,
      ],
      action: { label: texts.action, url: link },
      footer: [texts.expiry(validUntil(issued)), texts.notYou],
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
  opening: (appName: string, email: string) => string
  remembers: (signIn: string) => string
  forgot: string
  action: string
  expiry: (until: string) => string
  notYou: string
}

const TEXTS: Record<SiteLanguage, Texts> = {
  it: {
    subject: (appName) => `Hai già un account su ${appName}`,
    heading: "Un account ce l'hai già",
    opening: (appName, email) =>
      `Qualcuno ha provato a registrarsi su ${appName} con ${email}, che ha già un account. Non ne abbiamo creato un altro e non è cambiato niente.`,
    remembers: (signIn) => `Se sei stato tu e ricordi la password, accedi da ${signIn}.`,
    forgot: 'Se non la ricordi, scegline una nuova dal pulsante qui sotto: sei subito dentro.',
    action: 'Scegli una nuova password',
    expiry: (until) =>
      `Il link vale fino al ${until}; dopo puoi chiederne un altro dalla pagina di accesso.`,
    notYou:
      'Se non sei stato tu, ignora il messaggio: chi ha provato non sa che questo account esiste, e senza questa mail non può entrare.',
  },
  en: {
    subject: (appName) => `You already have an account on ${appName}`,
    heading: 'You already have an account',
    opening: (appName, email) =>
      `Somebody tried to sign up on ${appName} with ${email}, which already has an account. We did not create another one and nothing has changed.`,
    remembers: (signIn) => `If it was you and you remember the password, sign in at ${signIn}.`,
    forgot: 'If you do not, choose a new one with the button below: you are in right away.',
    action: 'Choose a new password',
    expiry: (until) =>
      `The link works until ${until}; after that you can ask for another from the sign-in page.`,
    notYou:
      'If it was not you, ignore this message: whoever tried does not know this account exists, and cannot get in without this mail.',
  },
}
