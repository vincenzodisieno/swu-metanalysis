import { test } from '@japa/runner'
import { compareVersions, readReleases } from '#services/changelog_service'

test.group('Changelog', () => {
  test('reads every version the changelog describes, newest first', async ({ assert }) => {
    const releases = await readReleases()

    assert.isAbove(releases.length, 0)
    for (const release of releases) {
      assert.match(release.version, /^\d+\.\d+\.\d+$/)
      assert.match(release.releasedOn, /^\d{4}-\d{2}-\d{2}$/)
      // The primary locale decides which versions exist, so every entry has it.
      assert.isArray(release.notes.it)
    }

    const versions = releases.map((release) => release.version)
    const sorted = [...versions].sort((a, b) => compareVersions(b, a))
    assert.deepEqual(versions, sorted)
  })

  test('keeps a section heading with the bullets under it', async ({ assert }) => {
    const [latest] = await readReleases()
    const sections = latest.notes.it ?? []

    assert.isAbove(sections.length, 0)
    for (const section of sections) {
      assert.isNotEmpty(section.heading)
      assert.isAbove(section.items.length, 0)
    }
  })

  test('orders versions by number rather than by string', ({ assert }) => {
    assert.isAbove(compareVersions('1.10.0', '1.9.0'), 0)
    assert.isBelow(compareVersions('1.0.9', '1.1.0'), 0)
    assert.equal(compareVersions('2.3.4', '2.3.4'), 0)
  })
})
