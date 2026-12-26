import OrganizerManager from '#managers/organizer_manager'
import OrganizerTransformer from '#transformers/organizer_transformer'
import { ORGANIZER_CONTACT_FIELDS } from '#models/organizer'
import {
  listOrganizersValidator,
  organizerSeasonValidator,
  recordOutcomeValidator,
  sendOrganizerMailValidator,
} from '#validators/organizer'
import OrganizerMailManager from '#managers/organizer_mail_manager'
import type { HttpContext } from '@adonisjs/core/http'

export default class OrganizersController {
  async index({ request, serialize }: HttpContext) {
    const params = await request.validateUsing(listOrganizersValidator)
    const manager = new OrganizerManager()
    const rows = await manager.list(params)

    return serialize(OrganizerTransformer.paginate(rows.all(), rows.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const manager = new OrganizerManager()
    const organizer = await manager.get(params.id)

    // Spelled out rather than spread: spreading the serialized envelope loses
    // `summary` from the generated client types, and the page then cannot see
    // the half of the response it exists to show.
    const payload = await serialize(OrganizerTransformer.transform(organizer))

    return {
      data: payload.data,
      summary: await manager.summary(organizer.id),
    }
  }

  /** The league table of one of their expansions; see OrganizerManager.season. */
  async season({ params, request }: HttpContext) {
    const { set } = await request.validateUsing(organizerSeasonValidator)
    const manager = new OrganizerManager()
    const organizer = await manager.get(params.id)
    return { data: await manager.season(organizer.id, set ?? null) }
  }

  /**
   * The contact block, on a route of its own.
   *
   * Not a field the public payload leaves out when the reader lacks the
   * permission: a conditional field is one forgotten branch away from being sent
   * to everyone, and what would leak is every shop's address in one request.
   * Here the only way to receive an address is to ask this route, and the only
   * way to reach this route is to hold the permission.
   */
  async contact({ params }: HttpContext) {
    const organizer = await new OrganizerManager().get(params.id)

    return {
      data: Object.fromEntries(
        ORGANIZER_CONTACT_FIELDS.map((field) => [field, organizer[field] ?? null])
      ),
    }
  }

  /**
   * The message as it would go out, and what has already gone out before.
   *
   * Reading the draft writes nothing: the point of a manual send is that a
   * person sees the words first, and a preview with a side effect would be a
   * send with extra steps.
   */
  async draft({ params }: HttpContext) {
    const mailer = new OrganizerMailManager()
    const id = Number(params.id)

    const sentSoFar = await mailer.history(id)

    // Spelled out rather than mapped over a field list: a record built from
    // `Object.fromEntries` types every value as the union of all of them, and
    // the page then cannot tell a date from a list of ids.
    return {
      data: await mailer.draft(id),
      history: sentSoFar.map((sent) => ({
        id: sent.id,
        toAddress: sent.toAddress,
        locale: sent.locale,
        subject: sent.subject,
        body: sent.body,
        tournamentIds: sent.tournamentIds,
        sentAt: sent.sentAt.toISO(),
        outcome: sent.outcome,
        answeredAt: sent.answeredAt?.toISO() ?? null,
        reimportJobId: sent.reimportJobId,
      })),
    }
  }

  /**
   * What the organizer answered, and the re-import that a yes sets off.
   *
   * Recorded by hand because nothing else can know: the reply lands in somebody's
   * inbox, not here.
   */
  async outcome({ params, request, auth, response }: HttpContext) {
    const { outcome } = await request.validateUsing(recordOutcomeValidator)

    try {
      const sent = await new OrganizerMailManager().record(
        Number(params.emailId),
        outcome,
        auth.user!.id
      )

      return {
        data: {
          id: sent.id,
          outcome: sent.outcome,
          answeredAt: sent.answeredAt?.toISO() ?? null,
          reimportJobId: sent.reimportJobId,
        },
      }
    } catch (error) {
      return response.unprocessableEntity({
        errors: [{ message: error instanceof Error ? error.message : String(error) }],
      })
    }
  }

  async send({ params, request, auth, response }: HttpContext) {
    const edited = await request.validateUsing(sendOrganizerMailValidator)

    try {
      const sent = await new OrganizerMailManager().send(Number(params.id), auth.user!.id, edited)

      return { data: { id: sent.id, sentAt: sent.sentAt.toISO(), toAddress: sent.toAddress } }
    } catch (error) {
      // The reasons this refuses are all things the page already knew - no
      // address, no events left, no mailbox configured - so they come back as a
      // plain refusal rather than as a five hundred.
      return response.unprocessableEntity({
        errors: [{ message: error instanceof Error ? error.message : String(error) }],
      })
    }
  }
}
