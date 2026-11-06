import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import { bracketRanks, type Pairing } from '#constants/bracket'

type RoundCount = { tournament_id: number; round_id: number; matches: number }
type MatchRow = {
  round_id: number
  entry_id: number | null
  opponent_entry_id: number | null
  winner: 'player' | 'opponent' | 'draw'
}

/**
 * Applies to the archive what the import now does on the way in: the top cut
 * ranked by how the bracket finished it; see bracketRanks.
 *
 * An event imported between its final and melee's final standings kept the
 * standings of the round before, top seed first, and nothing re-imports an
 * event once its days leave the import window. The rounds and their results
 * are stored, so this needs no scraping - it reads them back, and rewrites only
 * the ranks that move.
 *
 * Idempotent: on an event already in bracket order every rank is its own.
 */
export default class RerankBrackets extends BaseCommand {
  static commandName = 'tournaments:rerank'
  static description = 'Rank every top cut by how its bracket finished'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: 'Report what would change and write nothing' })
  declare dryRun: boolean

  async run() {
    const trx = await db.transaction()

    try {
      const counts = await trx.rawQuery<{ rows: RoundCount[] }>(
        `select r.tournament_id, r.id as round_id,
           count(m.id) filter (where m.original)::int as matches
         from rounds r
         left join matches m on m.round_id = r.id
         group by r.tournament_id, r.id
         order by r.tournament_id, r.id`
      )

      // Only the rounds whose counts could be a cut are worth their matches: a
      // tail of 1, 2, 4... read here from the counts alone, and settled by
      // bracketRanks on the matches themselves.
      const tails = new Map<number, number[]>()
      const byTournament = Map.groupBy(counts.rows, (row) => row.tournament_id)
      for (const [tournamentId, rounds] of byTournament) {
        const tail: number[] = []
        for (let i = rounds.length - 1; i >= 0; i--) {
          if (rounds[i].matches !== 2 ** tail.length) break
          tail.unshift(rounds[i].round_id)
        }
        if (tail.length >= 2) tails.set(tournamentId, tail)
      }

      const roundIds = [...tails.values()].flat()
      const matches = await trx.rawQuery<{ rows: MatchRow[] }>(
        `select round_id, entry_id, opponent_entry_id, winner
         from matches where original and round_id = any(:roundIds)`,
        { roundIds }
      )
      const matchesByRound = Map.groupBy(matches.rows, (row) => row.round_id)

      const entryIds = [
        ...new Set(matches.rows.flatMap((row) => [row.entry_id, row.opponent_entry_id])),
      ].filter((id): id is number => id !== null)
      const entries = await trx.rawQuery<{ rows: { id: number; rank: number | null }[] }>(
        `select id, rank from entries where id = any(:entryIds)`,
        { entryIds }
      )
      const rankOf = new Map(entries.rows.map((row) => [row.id, row.rank]))

      const changes: { id: number; rank: number }[] = []
      let events = 0
      for (const [tournamentId, tail] of tails) {
        const rounds: Pairing<number>[][] = tail.map((roundId) =>
          (matchesByRound.get(roundId) ?? []).map((row) => ({
            players: [row.entry_id, row.opponent_entry_id],
            winner:
              row.winner === 'player'
                ? row.entry_id
                : row.winner === 'opponent'
                  ? row.opponent_entry_id
                  : null,
          }))
        )

        const finished = bracketRanks(rounds, (id) => rankOf.get(id) ?? null)
        const moved = [...(finished ?? [])].filter(([id, rank]) => rankOf.get(id) !== rank)
        if (moved.length === 0) continue

        events += 1
        const champion = moved.find(([, rank]) => rank === 1)
        this.logger.info(
          `tournament ${tournamentId}: ${moved.length} ranks move` +
            (champion ? `, entry ${champion[0]} was ${rankOf.get(champion[0])} and wins` : '')
        )
        changes.push(...moved.map(([id, rank]) => ({ id, rank })))
      }

      this.logger.info(`${events} of ${tails.size} events with a top cut are out of bracket order`)

      if (this.dryRun || changes.length === 0) {
        await trx.rollback()
        if (this.dryRun) this.logger.info('dry run: nothing written')
        return
      }

      await trx.rawQuery(
        `update entries set rank = moved.rank
         from jsonb_to_recordset(:changes::jsonb) as moved(id int, rank int)
         where entries.id = moved.id`,
        { changes: JSON.stringify(changes) }
      )
      await trx.commit()

      this.logger.success(`re-ranked ${changes.length} entries across ${events} events`)
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
