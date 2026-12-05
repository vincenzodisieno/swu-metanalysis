import { BaseSchema } from '@adonisjs/lucid/schema'
import { firstCut, storedPairing, type StoredMatch } from '#constants/bracket'

type RoundMatch = StoredMatch & { round_id: number }

/**
 * How many players went through each event's first cut: day 2 where there was
 * one, the top cut otherwise; see firstCut.
 *
 * A top 8 is 50% of a sixteen-player room and 1% of an eight-hundred-player
 * one, so "made the top 8" read across events said more about the events than
 * about the decks. The cut each event really had is what the cut rate is
 * counted against.
 *
 * Measured here once for the events already stored, from their rounds; the
 * import measures every event it reads from now on.
 */
export default class extends BaseSchema {
  protected tableName = 'tournaments'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('cut_size').nullable()
    })

    this.defer(async (db) => {
      const tournaments = await db.from('tournaments').select('id', 'structure')

      for (const tournament of tournaments) {
        const result = await db.rawQuery<{ rows: RoundMatch[] }>(
          `select r.id as round_id, m.entry_id, m.opponent_entry_id, m.winner
           from rounds r
           join matches m on m.round_id = r.id and m.original
           where r.tournament_id = ?
           order by r.id, m.id`,
          [tournament.id]
        )
        const rounds = [...Map.groupBy(result.rows, (row) => row.round_id).values()].map(
          (matches) => matches.map(storedPairing)
        )

        const cut = firstCut(rounds, tournament.structure ?? '')
        if (cut === null) continue

        await db.from('tournaments').where('id', tournament.id).update({ cut_size: cut })
      }
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('cut_size')
    })
  }
}
