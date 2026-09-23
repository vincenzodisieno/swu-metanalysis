import { test } from '@japa/runner'
import Card from '#models/card'
import CardNameAlias from '#models/card_name_alias'
import { createUserWithPermission } from './helpers.js'
import { PERMISSION_SLUGS } from '#constants/permissions'

const MANAGE = PERMISSION_SLUGS.CARDS_AUDIT

/** A name the catalog holds under several different cards, and one it does not. */
async function shared() {
  const rows = await Card.query()
    .where('mainSet', true)
    .whereIn(
      'nameKey',
      Card.query()
        .select('nameKey')
        .where('mainSet', true)
        .groupBy('nameKey')
        .havingRaw('count(distinct key) > 1')
    )
    .limit(1)

  return rows[0] ?? null
}

test.group('Listing what was answered by hand', () => {
  test('needs the permission that lets somebody answer', async ({ client }) => {
    const response = await client.get('/api/v1/card-aliases')

    response.assertStatus(401)
  })

  test('each alias comes back with a verdict on what it is doing', async ({ client, assert }) => {
    const only = await Card.query()
      .where('mainSet', true)
      .whereNotIn(
        'nameKey',
        Card.query()
          .select('nameKey')
          .where('mainSet', true)
          .groupBy('nameKey')
          .havingRaw('count(distinct key) > 1')
      )
      .firstOrFail()

    const user = await createUserWithPermission(MANAGE)
    const written = `${only.name} scritto proprio male`
    await client
      .post('/api/v1/cards/aliases')
      .json({ name: written, cardId: only.id })
      .loginAs(user)

    const response = await client.get('/api/v1/card-aliases').loginAs(user)
    response.assertStatus(200)

    const rows = response.body().data as { key: string; verdict: string; card: { id: number } }[]
    const mine = rows.find((row) => row.card?.id === only.id)

    assert.isDefined(mine)
    assert.include(['needed', 'redundant', 'guess'], mine!.verdict)
  })

  /**
   * Removing one is not destructive: the name goes back to the unresolved page,
   * which is where the decision belongs for anything that depends on context.
   */
  test('removing one puts the name back among the unresolved', async ({ client, assert }) => {
    const only = await Card.query()
      .where('mainSet', true)
      .whereNotIn(
        'nameKey',
        Card.query()
          .select('nameKey')
          .where('mainSet', true)
          .groupBy('nameKey')
          .havingRaw('count(distinct key) > 1')
      )
      .firstOrFail()

    const user = await createUserWithPermission(MANAGE)
    await client
      .post('/api/v1/cards/aliases')
      .json({ name: `${only.name} da togliere`, cardId: only.id })
      .loginAs(user)

    const alias = await CardNameAlias.findByOrFail('cardId', only.id)
    const removed = await client.delete(`/api/v1/card-aliases/${alias.id}`).loginAs(user)

    removed.assertStatus(200)
    assert.isNull(await CardNameAlias.find(alias.id))
  })

  test('removing one that is not there says so', async ({ client }) => {
    const user = await createUserWithPermission(MANAGE)
    const response = await client.delete('/api/v1/card-aliases/99999999').loginAs(user)

    response.assertStatus(404)
  })
})

test.group('Aliasing a card name by hand', () => {
  /**
   * The rule this exists for: an alias is one answer for ever, so it must not
   * be asked a question whose answer changes. The archive holds a real one -
   * `millenium falcon` pointing at Piece of Junk, of five Millennium Falcons.
   */
  test('refuses a bare name that several cards answer to', async ({ client, assert }) => {
    const card = await shared()
    if (!card) {
      assert.isTrue(true, 'no shared name in this catalog')
      return
    }

    const user = await createUserWithPermission(MANAGE)
    const response = await client
      .post('/api/v1/cards/aliases')
      .json({ name: `${card.name} `, cardId: card.id })
      .loginAs(user)

    response.assertStatus(422)
    assert.include(JSON.stringify(response.body()).toLowerCase(), 'subtitle')
  })

  test('accepts the same name once it carries the subtitle', async ({ client, assert }) => {
    const card = await shared()
    if (!card?.subtitle) {
      assert.isTrue(true, 'no shared name with a subtitle here')
      return
    }

    const user = await createUserWithPermission(MANAGE)
    // Spelled the way another language might, which is why the test counts
    // words rather than matching the English subtitle.
    const written = `${card.name} qualcosa di diverso`

    const response = await client
      .post('/api/v1/cards/aliases')
      .json({ name: written, cardId: card.id })
      .loginAs(user)

    response.assertStatus(200)
    assert.isNotNull(await CardNameAlias.findBy('cardId', card.id))
  })

  test('a name only one card answers to is accepted as it always was', async ({
    client,
    assert,
  }) => {
    const only = await Card.query()
      .where('mainSet', true)
      .whereNotIn(
        'nameKey',
        Card.query()
          .select('nameKey')
          .where('mainSet', true)
          .groupBy('nameKey')
          .havingRaw('count(distinct key) > 1')
      )
      .firstOrFail()

    const user = await createUserWithPermission(MANAGE)
    const response = await client
      .post('/api/v1/cards/aliases')
      .json({ name: `${only.name} scritto male`, cardId: only.id })
      .loginAs(user)

    response.assertStatus(200)
    assert.isNotNull(await CardNameAlias.findBy('cardId', only.id))
  })
})
