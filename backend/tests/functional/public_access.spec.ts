import { test } from '@japa/runner'

/**
 * The three tiers declared at the top of start/routes.ts, asserted.
 *
 * A route that describes the game answers to nobody in particular; one that
 * describes a person or the app does not. The lists below are what makes that
 * a rule rather than an intention: a group added without a tier in mind fails
 * here rather than months later, in whichever direction it was wrong.
 */
const PUBLIC_ROUTES = [
  '/api/v1/meta/deck-scores',
  '/api/v1/meta/matchups',
  '/api/v1/tournaments',
  '/api/v1/tournaments/facets',
  '/api/v1/players',
  '/api/v1/entries',
  '/api/v1/entries/base-archetypes',
  '/api/v1/cards',
  '/api/v1/cards/sets',
  '/api/v1/articles',
  '/api/v1/releases',
  '/api/v1/format-changes',
  '/api/v1/sitemap',
  /* Who runs the events is a fact about the game, like a tournament: what is
     not public is the address to write to them at, which is a route of its own
     and is asserted closed below. */
  '/api/v1/organizers',
  '/api/v1/tournaments/places',
  /* About the app rather than the game, and open anyway: see StatusManager for
     what it keeps to itself. */
  '/api/v1/status',
]

const CLOSED_ROUTES = [
  '/api/v1/account/profile',
  '/api/v1/account/scope',
  '/api/v1/collection',
  '/api/v1/loans',
  '/api/v1/jobs/definitions',
  '/api/v1/job-runs',
  '/api/v1/users',
  '/api/v1/roles',
  '/api/v1/permissions',
  '/api/v1/sign-ins',
  '/api/v1/organizers/1/contact',
  '/api/v1/cards/unresolved',
]

test.group('Public access', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route} answers without a session`, async ({ client }) => {
      const response = await client.get(route)

      response.assertStatus(200)
    })
  }

  for (const route of CLOSED_ROUTES) {
    test(`${route} refuses without a session`, async ({ client }) => {
      const response = await client.get(route)

      response.assertStatus(401)
    })
  }

  /*
   * The two prefixes that carry both tiers. A gate on the group would have made
   * these pass for the wrong reason - the whole prefix closed - so they are
   * asserted next to the reads above, which are open on the same prefix.
   */
  test('writing to the format record still needs a session', async ({ client }) => {
    const response = await client.post('/api/v1/format-changes').json({})

    response.assertStatus(401)
  })

  // A payload the validator would accept, so a 401 can only mean the session
  // was missing rather than the body.
  test('naming an unresolved card still needs a session', async ({ client }) => {
    const response = await client
      .post('/api/v1/cards/aliases')
      .json({ name: 'Cad Bane', cardId: 1 })

    response.assertStatus(401)
  })

  test('a public list is really a list, not an empty shell', async ({ client, assert }) => {
    const response = await client.get('/api/v1/meta/deck-scores')

    response.assertStatus(200)
    const body = response.body() as unknown as { data: unknown }
    assert.isArray(body.data)
  })
})
