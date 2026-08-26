import { test } from '@japa/runner'
import { parseMeleeOrganizer, parseMeleeOrganizerId } from '#managers/scraper_manager'

/**
 * The page carries the mustache template beside the rendered values, which is
 * the whole difficulty: the first `mailto:` in the document is the placeholder,
 * and reading it stores `{{email}}` as somebody's address.
 */
const page = (email: string, socials = '') => `
  <title>City Comics | Melee</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet"/>
  <script type="x-tmpl-mustache">
    <a href="mailto:{{email}}">{{email}}</a>
  </script>
  <a href="/Hub/Organization/5382">City Comics</a>
  ${email ? `<a href="mailto:${email}">${email}</a>` : ''}
  <div id="org-socials">${socials}</div>
  <a href="https://cdn.example.com/asset.js">an asset, not a shop</a>`

test.group('parseMeleeOrganizerId', () => {
  test('reads the organization a tournament links to', ({ assert }) => {
    assert.equal(parseMeleeOrganizerId(page('')), 5382)
  })

  test('an event with no organization link says nothing', ({ assert }) => {
    assert.isUndefined(parseMeleeOrganizerId('<html><body>nothing here</body></html>'))
  })
})

test.group('parseMeleeOrganizer', () => {
  test('takes the address and not the placeholder beside it', ({ assert }) => {
    const organizer = parseMeleeOrganizer(page('info@citycomics.de'), 5382)

    assert.equal(organizer.name, 'City Comics')
    assert.equal(organizer.email, 'info@citycomics.de')
  })

  test('keeps the socials block as published, in order', ({ assert }) => {
    const organizer = parseMeleeOrganizer(
      page(
        'events@atomicempire.com',
        `<a class="social-link" href="https://www.facebook.com/groups/atomicempire"></a>
         <a class="social-link" href="https://discord.gg/Fc2xK2Y"></a>
         <a class="social-link" href="https://www.twitch.tv/atomicempire"></a>`
      ),
      570
    )

    assert.equal(organizer.email, 'events@atomicempire.com')
    // Nothing is sorted into a network: every attempt at that rule was wrong
    // about some link, and a host is all the label a link needs.
    assert.deepEqual(organizer.links, [
      'https://www.facebook.com/groups/atomicempire',
      'https://discord.gg/Fc2xK2Y',
      'https://www.twitch.tv/atomicempire',
    ])
  })

  test('takes no links from outside the socials block', ({ assert }) => {
    // The page links a font CDN and other assets. An earlier version stored
    // Google Fonts as a shop's website, which reads as a fact rather than as the
    // guess it was.
    assert.deepEqual(parseMeleeOrganizer(page('info@citycomics.de'), 5382).links, [])
  })

  test('an organization with no title is still recorded', ({ assert }) => {
    // The row exists to link tournaments together; a missing name is a label
    // problem, not a reason to lose the grouping.
    assert.equal(parseMeleeOrganizer('<html></html>', 99).name, 'Organization 99')
  })
})
