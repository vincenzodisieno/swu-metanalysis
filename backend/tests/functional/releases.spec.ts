import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import Release from '#models/release'
import ReleaseManager from '#managers/release_manager'
import transactionService from '#services/transaction_service'

async function seedRelease(version: string, releasedOn: string) {
  return Release.create({
    version,
    releasedOn: DateTime.fromISO(releasedOn),
    notes: { it: [{ heading: 'Aggiunto', items: [`nota di ${version}`] }] },
  })
}

test.group('Releases', () => {
  test('the latest release is the newest one', async ({ client }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: `releases-latest-${Date.now()}@example.com`,
      password: 'password123',
    })

    await seedRelease('99.0.0', '2099-01-01')
    await seedRelease('99.1.0', '2099-02-01')

    const response = await client.get('/api/v1/releases/latest').loginAs(user)

    response.assertStatus(200)
    response.assertBodyContains({ data: { version: '99.1.0' } })
  })

  test('the list is closed to anyone without a session', async ({ client }) => {
    const response = await client.get('/api/v1/releases')

    response.assertStatus(401)
  })

  test('syncing twice records each version once', async ({ assert }) => {
    const trx = await db.transaction()

    try {
      const first = await transactionService.runWithTrx(trx, () => new ReleaseManager().sync())
      const second = await transactionService.runWithTrx(trx, () => new ReleaseManager().sync())

      assert.isAbove(first.created.length + first.updated.length, 0)
      assert.isEmpty(second.created)
      assert.deepEqual(second.updated, [...first.created, ...first.updated])
      // Claimed by the first pass, so the second has nothing left to announce.
      assert.isEmpty(second.announced)
    } finally {
      await trx.rollback()
    }
  })
})
