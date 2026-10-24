import { test } from '@japa/runner'
import { EMBEDS_PER_MESSAGE, jobFailureEmbed } from '#services/discord_service'

const RUN = {
  id: 42,
  jobName: 'ImportMeleeTournaments',
  queue: 'scraper',
  attempt: 3,
  error: 'the results table never settled on 2026/10/18',
  payload: { daysBack: 3, through: 'today' },
  startedAt: new Date('2026-10-18T09:00:00Z'),
  finishedAt: new Date('2026-10-18T09:12:00Z'),
}

test.group('Job failure alert', () => {
  test('names the job, links its run and quotes the error', ({ assert }) => {
    const embed = jobFailureEmbed(RUN, 'https://swu.example/')

    assert.equal(embed.title, 'ImportMeleeTournaments non è riuscito')
    assert.equal(embed.url, 'https://swu.example/jobs/42')
    assert.include(embed.description, '```\nthe results table never settled on 2026/10/18\n```')
    assert.include(embed.description, 'tentativo 3')
    assert.include(embed.description, '`scraper`')
    assert.include(embed.description, '"daysBack":3')
    assert.equal(embed.timestamp, '2026-10-18T09:12:00.000Z')
  })

  test('a full message stays inside what Discord accepts', ({ assert }) => {
    const long = {
      ...RUN,
      jobName: 'ImportUpcomingTournaments',
      error: 'x'.repeat(5000),
      payload: { targetMeleeLinks: 'https://melee.gg/Tournament/View/1 '.repeat(200) },
    }

    const embeds = Array.from({ length: EMBEDS_PER_MESSAGE }, () => jobFailureEmbed(long))
    const text = embeds.reduce(
      (sum, embed) => sum + embed.title.length + embed.description.length,
      0
    )

    assert.isAtMost(text, 6000)
  })

  test('a fence inside the error does not close the block', ({ assert }) => {
    const embed = jobFailureEmbed({ ...RUN, error: 'parse failed near ```json' })

    assert.lengthOf(embed.description.match(/```/g) ?? [], 2)
  })

  test('says nothing about a payload it does not have', ({ assert }) => {
    const embed = jobFailureEmbed({ ...RUN, payload: {}, error: null })

    assert.notInclude(embed.description, '{}')
    assert.include(embed.description, 'No error was recorded.')
    assert.isUndefined(embed.url)
  })
})
