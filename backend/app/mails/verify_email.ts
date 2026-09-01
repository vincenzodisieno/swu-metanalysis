import { BaseMail } from '@adonisjs/mail'
import env from '#start/env'
import type User from '#models/user'
import type { IssuedToken } from '#managers/password_reset_manager'
import { renderMail, renderMailText, type MailContent } from '#mails/templates/layout'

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

    const appName = env.get('MAIL_FROM_NAME', 'metanalysis')
    this.subject = `Conferma il tuo indirizzo su ${appName}`

    this.#content = {
      heading: 'Ci siamo quasi',
      paragraphs: [
        `Qualcuno ha registrato un account su ${appName} con questo indirizzo. Se sei stato tu, confermalo e sei dentro.`,
      ],
      action: { label: 'Conferma indirizzo', url: link },
      footer: [
        `L'indirizzo con cui accederai è ${user.email}.`,
        `Il link vale fino al ${issued.expiresAt.setLocale('it').toFormat("d LLLL yyyy 'alle' HH:mm")}; dopo puoi chiederne un altro dalla pagina di accesso.`,
        'Se non ti sei registrato tu, ignora il messaggio: senza questa conferma nessuno entra con questo indirizzo.',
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
