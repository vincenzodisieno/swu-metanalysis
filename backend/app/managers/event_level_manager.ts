import EventLevel from '#models/event_level'
import transactionService from '#services/transaction_service'
import { updateEventLevelsValidator } from '#validators/event_level'

export type EventLevelRow = {
  type: string
  /** Null for a type that is in the archive but not on the ladder yet. */
  rank: number | null
  tournaments: number
}

/**
 * The ladder of event tiers, as the System page edits it.
 *
 * Every type the archive holds is listed, ranked or not: a tier melee starts
 * using next season turns up here unranked the first time an event of it is
 * imported, which is how somebody finds out it needs a place.
 */
export default class EventLevelManager {
  async list(): Promise<EventLevelRow[]> {
    const trx = transactionService.getTransaction()
    const result = await trx.rawQuery<{
      rows: { type: string; rank: number | null; tournaments: number }[]
    }>(
      `select coalesce(el.type, t.type) as type, el.rank, coalesce(t.tournaments, 0)::int as tournaments
       from event_levels el
       full join (
         select type, count(*) as tournaments from tournaments where type <> '' group by type
       ) t on t.type = el.type
       order by el.rank nulls last, coalesce(el.type, t.type)`
    )
    return result.rows.map((row) => ({ ...row, rank: row.rank === null ? null : Number(row.rank) }))
  }

  async update(payload: unknown): Promise<EventLevelRow[]> {
    const { levels } = await updateEventLevelsValidator.validate(payload)
    const trx = transactionService.getTransaction()

    for (const level of levels) {
      if (level.rank === null) {
        await EventLevel.query({ client: trx }).where('type', level.type).delete()
      } else {
        await EventLevel.updateOrCreate(
          { type: level.type },
          { type: level.type, rank: level.rank },
          { client: trx }
        )
      }
    }
    return this.list()
  }
}
