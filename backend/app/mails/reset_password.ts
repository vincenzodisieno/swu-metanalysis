import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'

export default class ResetPassword extends BaseMail {
  subject: string

  #content: MailContent

  constructor(
    private user: User,
    link: string,
    issued: IssuedToken
  ) {
    super()

    const appName = env.get('MAIL_FROM_NAME', 'metanalysis')
    this.subject = `Reimposta la password di ${appName}`

    this.#content = {
      heading: 'Reimposta la password',
      paragraphs: [
        `Qualcuno ha chiesto di reimpostare la password dell'account ${user.email}.`,
        'Se sei stato tu, scegli una password nuova dal pulsante qui sotto.',
      ],
      action: { label: 'Scegli una nuova password', url: link },
      footer: [
        `Il link vale fino al ${issued.expiresAt.setLocale('it').toFormat("d LLLL yyyy 'alle' HH:mm")}.`,
        'Se non sei stato tu, ignora il messaggio: la password attuale resta valida e nessuno ha potuto vederla.',
        'Aprendo il link tutte le sessioni aperte vengono chiuse, comprese quelle di chi avesse la vecchia password.',
      ],
    }
  }

  prepare() {
    this.message
      .to(this.user.email)
      .html(renderMail(this.#content))
      .text(renderMailText(this.#content))
  }
}
