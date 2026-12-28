import { createHmac } from 'node:crypto'
import env from '#start/env'
import Player from '#models/player'
import transactionService from '#services/transaction_service'

/**
 * The players who asked not to appear.
 *
 * Their matches stay, because the decks' figures are made of them; the name and the photo
 * go. What is kept in their place is a fingerprint of the name, or the next tournament they
 * play would be imported as somebody new and bring the name back.
 */
export async function hidePlayer(id: number): Promise<Player> {
  const player = await Player.query()
    .useTransaction(transactionService.getTransaction())
    .where('id', id)
    .firstOrFail()
  if (player.hiddenName) return player

  player.hiddenName = fingerprintOf(player.name)
  player.name = `Anonymous ${player.id}`
  player.profileImageUrl = null
  return player.save()
}

/** Which of these scraped names belong to somebody hidden, and to which row. */
export async function hiddenAmong(names: string[]): Promise<Map<string, number>> {
  const nameOf = new Map(names.map((name) => [fingerprintOf(name), name]))
  const hidden = await Player.query()
    .useTransaction(transactionService.getTransaction())
    .whereIn('hidden_name', [...nameOf.keys()])
  return new Map(hidden.map((player) => [nameOf.get(player.hiddenName!)!, player.id]))
}

/** Keyed: without the application's key nobody can try names until one matches. */
const fingerprintOf = (name: string) =>
  createHmac('sha256', env.get('APP_KEY').release()).update(name).digest('hex')
