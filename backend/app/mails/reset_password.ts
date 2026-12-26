import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'
import { validUntil } from '#mails/templates/expiry'
import { siteLanguage, type SiteLanguage } from '#services/site_url'

export default class ResetPassword extends BaseMail {
  subject: string

  #content: MailContent

  constructor(
    private user: User,
    link: string,
    issued: IssuedToken
  ) {
    super()

    const language = siteLanguage(issued.locale)
    const texts = TEXTS[language]

    this.subject = texts.subject(env.get('MAIL_FROM_NAME', 'metanalysis'))
    this.#content = {
      language,
      heading: texts.heading,
      paragraphs: [texts.asked(user.email), texts.wasYou],
      action: { label: texts.action, url: link },
      footer: [texts.expiry(validUntil(issued)), texts.notYou, texts.sessions],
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
  asked: (email: string) => string
  wasYou: string
  action: string
  expiry: (until: string) => string
  notYou: string
  sessions: string
}

const TEXTS: Record<SiteLanguage, Texts> = {
  it: {
    subject: (appName) => `Reimposta la password di ${appName}`,
    heading: 'Reimposta la password',
    asked: (email) => `Qualcuno ha chiesto di reimpostare la password dell'account ${email}.`,
    wasYou: 'Se sei stato tu, scegli una password nuova dal pulsante qui sotto.',
    action: 'Scegli una nuova password',
    expiry: (until) => `Il link vale fino al ${until}.`,
    notYou:
      'Se non sei stato tu, ignora il messaggio: la password attuale resta valida e nessuno ha potuto vederla.',
    sessions:
      'Aprendo il link tutte le sessioni aperte vengono chiuse, comprese quelle di chi avesse la vecchia password.',
  },
  en: {
    subject: (appName) => `Reset your ${appName} password`,
    heading: 'Reset your password',
    asked: (email) => `Somebody asked to reset the password of the account ${email}.`,
    wasYou: 'If it was you, choose a new password with the button below.',
    action: 'Choose a new password',
    expiry: (until) => `The link works until ${until}.`,
    notYou:
      'If it was not you, ignore this message: your current password still works and nobody has seen it.',
    sessions:
      'Setting a new password closes every open session, including that of anybody holding the old one.',
  },
}
