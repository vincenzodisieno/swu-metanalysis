import mail from '@adonisjs/mail/services/main'
import { DateTime } from 'luxon'
import env from '#start/env'
import Organizer from '#models/organizer'
import OrganizerEmail from '#models/organizer_email'
import Tournament from '#models/tournament'
import transactionService from '#services/transaction_service'
import JobManager from '#managers/job_manager'
import { MAIL_COPY, localeFor, type MailLocale, type MailOutcome } from '#constants/organizer_mail'

export type MailDraft = {
  to: string | null
  locale: MailLocale | 'en'
  subject: string
  body: string
  tournamentIds: number[]
  /** Why it cannot be sent yet, or null. Spelled out so the button can say it. */
  blocked: string | null
}

export default class OrganizerMailManager {
  /**
   * The events an organizer never finalised.
   *
   * Oldest first: a reminder is worth more on the event somebody has forgotten
   * than on last weekend's, which may simply not be done yet.
   */
  private async pending(organizerId: number): Promise<Tournament[]> {
    const trx = transactionService.getTransaction()

    return Tournament.query({ client: trx })
      .where('organizerId', organizerId)
      .whereNotExists((query) =>
        query
          .from('entries')
          .whereRaw('entries.tournament_id = tournaments.id')
          .whereNotNull('rank')
      )
      .orderBy('date', 'asc')
  }

  /**
   * The message, in English and in the organizer's own language where there is
   * one, ready to be read before anyone sends it.
   *
   * Built rather than stored: nothing is written until someone presses send, so
   * opening the page costs nothing and reading the draft commits to nothing.
   */
  async draft(organizerId: number): Promise<MailDraft> {
    const trx = transactionService.getTransaction()
    const organizer = await Organizer.findOrFail(organizerId, { client: trx })
    const events = await this.pending(organizerId)

    // Every event of theirs is in one country in practice, but the data does not
    // promise it: the language follows the majority rather than the first row.
    const counts = new Map<string, number>()
    for (const event of events) counts.set(event.country, (counts.get(event.country) ?? 0) + 1)
    const country = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
    const locale = localeFor(country)

    const lines = events.map(
      (event) => `  - ${event.date.toISODate()} — ${event.type} — ${event.meleeLink}`
    )

    // Signed by a person. A request like this reads as one player asking about
    // one event, and an unsigned one reads as a system - which is the difference
    // between a note somebody answers and a note somebody filters.
    const signature = env.get('MAIL_SIGNATURE', '').trim()

    const half = (copy: (typeof MAIL_COPY)['en']) =>
      [
        copy.greeting,
        '',
        copy.opener(events.length),
        '',
        copy.listIntro(events.length),
        ...lines,
        '',
        copy.cannot(events.length),
        '',
        copy.ask(events.length),
        '',
        copy.thanks,
        '',
        copy.signoff,
        // Dropped rather than left blank when nobody is configured: a sign-off
        // followed by an empty line reads as a message someone forgot to finish.
        ...(signature ? [signature] : []),
      ].join('\n')

    const english = MAIL_COPY.en
    const body = locale
      ? `${half(MAIL_COPY[locale])}\n\n${'—'.repeat(24)}\n\n${half(english)}`
      : half(english)

    const subject = locale
      ? `${MAIL_COPY[locale].subject(events.length)} / ${english.subject(events.length)}`
      : english.subject(events.length)

    return {
      to: organizer.email,
      locale: locale ?? 'en',
      subject,
      body,
      tournamentIds: events.map((event) => event.id),
      blocked: this.blockedReason(organizer, events.length),
    }
  }

  /**
   * Everything that would make sending pointless or wrong, checked before the
   * button rather than after the click.
   */
  private blockedReason(organizer: Organizer, events: number): string | null {
    if (events === 0) return 'no-events'
    if (!organizer.email) return 'no-address'
    if (!env.get('SMTP_HOST')) return 'no-mailbox'
    return null
  }

  /**
   * Sends the message, as edited or as drafted.
   *
   * `blocked` is still checked against the draft even when the words came from
   * the page: what stops a send is having nobody to write to or nothing to ask
   * about, and neither of those is something rewording can fix.
   */
  async send(
    organizerId: number,
    sentByUserId: number,
    edited: { subject?: string; body?: string } = {}
  ): Promise<OrganizerEmail> {
    const trx = transactionService.getTransaction()
    const organizer = await Organizer.findOrFail(organizerId, { client: trx })
    const draft = await this.draft(organizerId)

    if (draft.blocked) throw new Error(`Cannot write to this organizer: ${draft.blocked}`)

    const subject = edited.subject?.trim() || draft.subject
    const body = edited.body?.trim() || draft.body

    await mail.send((message) => {
      message.to(draft.to!).subject(subject).text(body)
    })

    /*
     * Logged after the send, and with the body as it went out.
     *
     * The other order would record a message that may never have left; this one
     * can lose the record of one that did, which is the failure worth having:
     * a missing log line is noticed by whoever writes twice, while a phantom one
     * silently stops anybody from writing at all.
     */
    return OrganizerEmail.create(
      {
        organizerId: organizer.id,
        toAddress: draft.to!,
        locale: draft.locale,
        subject,
        body,
        tournamentIds: draft.tournamentIds,
        sentByUserId,
        sentAt: DateTime.now(),
      },
      { client: trx }
    )
  }

  /**
   * Records what came back, and re-imports the events when it was a yes.
   *
   * The import is the whole point of the yes: an organizer who publishes the
   * standings changes nothing here until somebody goes and reads them again, and
   * asking a person to remember that step is asking them to forget it.
   *
   * Restricted to the events the message was about - `targetMeleeLinks` - so a
   * yes re-reads what was asked for and nothing else. The window is the span of
   * those events, because the import walks days rather than links.
   */
  async record(emailId: number, outcome: MailOutcome, userId: number): Promise<OrganizerEmail> {
    const trx = transactionService.getTransaction()
    const sent = await OrganizerEmail.findOrFail(emailId, { client: trx })

    sent.outcome = outcome
    sent.answeredAt = DateTime.now()

    // Only once. A second yes on the same message would start a second import of
    // the same days, and the button says so rather than quietly doing nothing.
    if (outcome === 'yes' && !sent.reimportJobId) {
      const events = await Tournament.query({ client: trx }).whereIn('id', sent.tournamentIds)
      const job = await new JobManager().reimportTournaments(events, userId)
      if (job) sent.reimportJobId = job.jobId
    }

    await sent.useTransaction(trx).save()
    return sent
  }

  async history(organizerId: number): Promise<OrganizerEmail[]> {
    const trx = transactionService.getTransaction()

    return OrganizerEmail.query({ client: trx })
      .where('organizerId', organizerId)
      .orderBy('sent_at', 'desc')
  }
}
