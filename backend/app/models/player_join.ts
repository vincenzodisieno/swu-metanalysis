import { column } from '@adonisjs/lucid/orm'
import { PlayerJoinSchema } from '#database/schema'

/** What a row of `players` said of somebody before it was joined to another. */
export type PlayerWas = {
  name: string
  username: string | null
  profileImageUrl: string | null
}

const json = { prepare: (value: unknown) => (value === null ? null : JSON.stringify(value)) }

/** Two rows that turned out to be one person, and what it takes to undo it; see player_joins.ts. */
export default class PlayerJoin extends PlayerJoinSchema {
  /** Null about somebody who asked not to appear: their name is kept nowhere. */
  @column(json)
  declare playerWas: PlayerWas | null

  @column(json)
  declare joinedWas: PlayerWas | null

  /** What `formerId`, the row with the older name, had played. The rest is of the other. */
  @column(json)
  declare formerTournaments: number[]
}
