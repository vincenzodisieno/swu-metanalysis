import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto'
import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import env from '#start/env'
import DiscordBotManager from '#managers/discord_bot_manager'
import Tournament from '#models/tournament'
import transactionService from '#services/transaction_service'
import db from '@adonisjs/lucid/services/db'
import { SET_IN_ORDER } from '#constants/star_wars'
import { INTERACTION, INTERACTION_REPLY, type DiscordInteraction } from '#constants/discord'
import { beats, createEvent, enter, HERA, THRAWN } from './small_field.js'

const ENDPOINT = '/api/v1/discord/interactions'
const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const RAW_KEY = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')

function send(client: ApiClient, interaction: DiscordInteraction, key: KeyObject = privateKey) {
  const timestamp = '1782000000'
  const signature = sign(null, Buffer.from(timestamp + JSON.stringify(interaction)), key)
  return client
    .post(ENDPOINT)
    .header('x-signature-ed25519', signature.toString('hex'))
    .header('x-signature-timestamp', timestamp)
    .json(interaction)
}

const inTransaction = <T>(work: () => Promise<T>): Promise<T> =>
  db.transaction(async (trx) => transactionService.runWithTrx(trx, work))

/** The newest set with these two decks alone in it: the bot always opens on the newest. */
async function aFieldOfItsOwn() {
  const newest = SET_IN_ORDER[SET_IN_ORDER.length - 1]
  await Tournament.query().where('set', newest).update({ set: 'OLD' })
  const event = await createEvent('Botland')
  await event.tournament.merge({ set: newest }).save()
  const hera = await enter(event, HERA, { rank: 1 })
  const thrawn = await enter(event, THRAWN, { rank: 2 })
  await beats(event, hera, thrawn)
}

test.group('Discord bot', (group) => {
  group.each.setup(() => {
    env.set('DISCORD_PUBLIC_KEY', RAW_KEY)
    return () => env.set('DISCORD_PUBLIC_KEY', '')
  })

  test('answers a ping signed by Discord, and nobody else', async ({ client, assert }) => {
    const answered = await send(client, { type: INTERACTION.ping })
    answered.assertStatus(200)
    assert.deepEqual(answered.body(), { type: INTERACTION_REPLY.pong })

    const stranger = generateKeyPairSync('ed25519').privateKey
    const refused = await send(client, { type: INTERACTION.ping }, stranger)
    refused.assertStatus(401)
    const unsigned = await client.post(ENDPOINT).json({ type: INTERACTION.ping })
    unsigned.assertStatus(401)
  })

  test('does not exist until the application is set up', async ({ client }) => {
    env.set('DISCORD_PUBLIC_KEY', '')
    const response = await send(client, { type: INTERACTION.ping })
    response.assertStatus(404)
  })

  test('suggests the decks whose name holds the words typed', async ({ client, assert }) => {
    await aFieldOfItsOwn()
    const response = await send(client, {
      type: INTERACTION.autocomplete,
      data: { name: 'deck', options: [{ name: 'name', value: 'thrawn secur', focused: true }] },
    })
    response.assertStatus(200)
    const { choices } = (response.body() as { data: { choices: { value: string }[] } }).data
    assert.deepEqual(
      choices.map((choice) => choice.value),
      ['Grand Admiral Thrawn||Security Complex']
    )
  })

  test('writes the field, a deck and a matchup in the reader’s language', async ({ assert }) => {
    await aFieldOfItsOwn()
    const ask = (locale: string, name: string, ...values: string[]) =>
      inTransaction(() =>
        new DiscordBotManager().reply({
          type: INTERACTION.command,
          locale,
          data: { name, options: values.map((value) => ({ name: 'deck', value })) },
        })
      )

    const field = await ask('it', 'meta')
    assert.include(field.description, 'Hera Syndulla')
    assert.match(field.description, /rilevanza [\d,]+%, [\d,]+% di vittorie/)
    assert.include(field.description, '/it/meta/hera-syndulla/echo-base')

    const deck = await ask('en-US', 'deck', 'hera')
    assert.include(deck.description, 'win rate over 1 matches')
    assert.include(deck.url!, '/meta/hera-syndulla/echo-base')

    const matchup = await ask('en-GB', 'matchup', 'hera', 'thrawn')
    assert.include(matchup.description, '**100.0%** win rate for the first deck: 1-0')
    assert.match(matchup.description, /Overall it wins [\d.]+%: .* is about [\d.]+%/)

    const unknown = await ask('it', 'deck', 'Jar Jar Binks')
    assert.equal(unknown.title, 'Mazzo non trovato')
  })
})
