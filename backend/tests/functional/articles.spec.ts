import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import User from '#models/user'
import Article from '#models/article'
import { encodeListQuery } from '#constants/list_query'

async function seedArticle(locale: string, slug: string, publishedAt: string) {
  return Article.create({
    locale,
    slug,
    title: `${slug} title`,
    description: `${slug} description`,
    url: `https://starwarsunlimited.com/articles/${slug}`,
    publishedAt: DateTime.fromISO(publishedAt),
  })
}

/**
 * A locale the import never writes, so these rows are the only ones the query
 * can answer with. Seeding under `en` left the assertions at the mercy of how
 * much real news the database happened to hold: 300-odd imported articles push
 * anything seeded here off the first page.
 */
const TEST_LOCALE = 'zz'

test.group('Articles', () => {
  test('lists the newest article first', async ({ client, assert }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: `articles-order-${Date.now()}@example.com`,
      password: 'password123',
    })

    await seedArticle(TEST_LOCALE, 'older-piece', '2026-01-01T12:00:00Z')
    await seedArticle(TEST_LOCALE, 'newer-piece', '2026-06-01T12:00:00Z')

    const q = encodeListQuery({
      filters: [{ field: 'locale', operator: 'eq', value: TEST_LOCALE }],
      sort: [],
    })
    const response = await client.get('/api/v1/articles').qs({ q }).loginAs(user)

    response.assertStatus(200)
    const slugs = response.body().data.map((article: { slug: string }) => article.slug)
    assert.deepEqual(slugs, ['newer-piece', 'older-piece'])
  })

  test('narrows to one locale', async ({ client, assert }) => {
    const user = await User.create({
      fullName: 'Rex Base',
      email: `articles-locale-${Date.now()}@example.com`,
      password: 'password123',
    })

    await seedArticle('en', 'english-piece', '2026-05-01T12:00:00Z')
    await seedArticle(TEST_LOCALE, 'other-piece', '2026-05-01T12:00:00Z')

    const q = encodeListQuery({
      filters: [{ field: 'locale', operator: 'eq', value: TEST_LOCALE }],
      sort: [],
    })
    const response = await client.get('/api/v1/articles').qs({ q }).loginAs(user)

    response.assertStatus(200)
    const locales = response.body().data.map((article: { locale: string }) => article.locale)
    assert.isNotEmpty(locales)
    assert.deepEqual([...new Set(locales)], [TEST_LOCALE])
  })

  // The publisher's own announcements, republished: there is nothing here to
  // gate, and a reader who has to sign in to read the news does not read it.
  test('is open to anyone', async ({ client }) => {
    const response = await client.get('/api/v1/articles')

    response.assertStatus(200)
  })
})
