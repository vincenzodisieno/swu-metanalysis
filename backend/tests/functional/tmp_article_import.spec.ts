import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import ArticleManager from '#managers/article_manager'
import Article from '#models/article'
import transactionService from '#services/transaction_service'

test.group('TempArticleImport', () => {
  test('imports the live feed', async ({ assert }) => {
    const manager = new ArticleManager()
    const trx = await db.transaction()
    const results = await transactionService.runWithTrx(trx, () => manager.import(['it']))
    await trx.commit()
    console.log('RESULTS', JSON.stringify(results))

    const rows = await Article.query().orderBy('published_at', 'desc').limit(3)
    console.log('ROWS', JSON.stringify(rows.map((r) => r.serialize())))
    assert.isAbove(rows.length, 0)
  }).timeout(120_000)
})
