import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'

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

    const appName = env.get('MAIL_FROM_NAME', 'metanalysis')
    this.subject = `Il tuo accesso a ${appName}`

    const opener = invitedBy
      ? `${invitedBy} ha creato un account per te su ${appName}.`
      : `È stato creato un account per te su ${appName}.`

    this.#content = {
      heading: `Benvenuto su ${appName}`,
      paragraphs: [
        opener,
        'Per entrare devi solo scegliere la tua password. Nessuno la conosce e nessuno può leggerla: non è stata generata per te.',
      ],
      action: { label: 'Scegli la password', url: link },
      footer: [
        `L'indirizzo con cui accederai è ${user.email}.`,
        `Il link vale fino al ${issued.expiresAt.setLocale('it').toFormat("d LLLL yyyy 'alle' HH:mm")}; dopo si richiede un nuovo invito.`,
        'Se non aspettavi questo messaggio, ignoralo: senza il link non succede nulla.',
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
