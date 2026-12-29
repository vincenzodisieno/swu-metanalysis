import { middleware } from '#start/kernel'
import { openTransactionsLast } from '#start/transactions'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
import { PERMISSION_SLUGS } from '#constants/permissions'
import {
  throttleAuth,
  throttleFeedback,
  throttleRecovery,
  throttleUnsubscribe,
  throttleUsage,
} from '#start/limiter'

/**
 * Every group below is in exactly one of three tiers, and which one it is
 * decides its middleware. The rule, so that a group added later lands in the
 * right one without anybody having to guess:
 *
 * - **Public** — describes the game, not a person. Tournaments, players,
 *   entries, meta, the card catalog, articles, releases, and the record of what
 *   changed about the format. No middleware at all: these are the pages the app
 *   exists to show, and a reader who has to sign in to see them is a reader who
 *   leaves. They are also the only ones a search engine can ever index.
 *
 * - **Private** — one person's own data. The profile, the stored scope, the
 *   collection, the loans. `middleware.auth()` and no permission: the session
 *   *is* the authorisation, and every query in those managers is scoped to it
 *   rather than to anything in the request.
 *
 * - **Administrative** — describes the app or its members. Users, roles,
 *   permissions, sign-ins, jobs, job runs, the unresolved-card audit, writing to
 *   organizers, and editing the format record. `middleware.auth()` plus the
 *   permission that names the act.
 *
 * Two consequences worth stating, because they are what makes the split safe:
 * a public route may never read `userService.getUser()`, which throws without a
 * session; and where one prefix carries both tiers - `cards`, `format-changes` -
 * the gate goes on the individual route rather than on the group, so adding a
 * sibling route does not silently inherit or lose it.
 *
 * `organizers` is the one deliberate exception: the list itself says nothing
 * private, but the group also carries contact addresses and the outbound
 * mailbox, so the whole prefix stays administrative until the public half is
 * split out.
 *
 * `status` is the exception the other way: it describes the app, and is public
 * because whatever watches the app from outside has no session to bring.
 */

router.get('/', () => {
  return { hello: 'world' }
})

/*
 * What a reader's page says about itself, so no session; what it adds up to is the
 * admin's, further down.
 *
 * Out of the group below, and so without a transaction. Both are written on a connection
 * of their own, and a request that already held one waited for a second: thirty pages
 * opened in the same instant took every connection there was, and each waited for another
 * to give one back. The API answered nobody for two minutes.
 */
router
  .group(() => {
    router.post('/', [controllers.Usage, 'store'])
    router.post('errors', [controllers.ErrorReports, 'store'])
  })
  .prefix('/api/v1/usage')
  .as('usage')
  .use(throttleUsage)

const api = router
  .group(() => {
    router
      .group(() => {
        router
          .group(() => {
            router.post('signup', [controllers.Auth, 'signup'])
            router.post('login', [controllers.Auth, 'login'])
            router.post('guest', [controllers.Auth, 'guest'])
          })
          .use(throttleAuth)

        // Unauthenticated by necessity: whoever needs these has no way in.
        router
          .group(() => {
            router.post('forgot-password', [controllers.Auth, 'forgotPassword'])
            router.get('reset-password/:token', [controllers.Auth, 'checkResetToken'])
            router.post('reset-password', [controllers.Auth, 'resetPassword'])
            router.post('verify-email', [controllers.Auth, 'verifyEmail'])
            router.post('resend-verification', [controllers.Auth, 'resendVerification'])
          })
          .use(throttleRecovery)
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('profile', [controllers.Auth, 'profile'])
        router.post('logout', [controllers.Auth, 'logout'])
        router.get('scope', [controllers.Scope, 'show'])
        router.put('scope', [controllers.Scope, 'update'])
      })
      .prefix('account')
      .as('profile')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('/', [controllers.Roles, 'index'])
        router.get(':id', [controllers.Roles, 'show'])
        router.post('/', [controllers.Roles, 'store'])
        router.put(':id', [controllers.Roles, 'update'])
        router.delete(':id', [controllers.Roles, 'destroy'])
      })
      .prefix('roles')
      .as('roles')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.ROLES_MANAGE] }),
      ])

    router
      .group(() => {
        router.get('/', [controllers.Permissions, 'index'])
        router.get(':id', [controllers.Permissions, 'show'])
      })
      .prefix('permissions')
      .as('permissions')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.ROLES_MANAGE] }),
      ])

    router
      .group(() => {
        router
          .group(() => {
            router.get('/', [controllers.Users, 'index'])
            router.get(':id', [controllers.Users, 'show'])
          })
          .use(middleware.permission({ permissions: [PERMISSION_SLUGS.USERS_VIEW] }))

        router
          .group(() => {
            router.post('/', [controllers.Users, 'store'])
            router.post(':id/invite', [controllers.Users, 'invite'])
            router.put(':id', [controllers.Users, 'update'])
            router.delete(':id', [controllers.Users, 'destroy'])
          })
          .use(middleware.permission({ permissions: [PERMISSION_SLUGS.USERS_MANAGE] }))
      })
      .prefix('users')
      .as('users')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('/', [controllers.JobRuns, 'index'])
        router.get(':id', [controllers.JobRuns, 'show'])
      })
      .prefix('job-runs')
      .as('jobRuns')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.JOBS_VIEW] }),
      ])

    router
      .group(() => {
        router.get('/', [controllers.Tournaments, 'index'])
        router.get('facets', [controllers.Tournaments, 'facets'])
        router.get('places', [controllers.Tournaments, 'places'])
        // Before `:id`, which would otherwise swallow the literal path.
        router.get('upcoming', [controllers.Upcoming, 'index'])
        // Before the bare parameter, or `cards` would be read as an id.
        router.get(':id/cards', [controllers.Tournaments, 'cards'])
        router.get(':id/decks', [controllers.Tournaments, 'decks'])
        router.get(':id', [controllers.Tournaments, 'show'])
      })
      .prefix('tournaments')
      .as('tournaments')
      .use(middleware.publicCache({ shared: true }))

    /*
     * Its own prefix rather than another verb on `cards/aliases`: the registry
     * the frontend is typed from keys a route by its path, so a GET and a POST
     * on the same one are a single entry and only the first survives.
     */
    router
      .group(() => {
        router.get('/', [controllers.Cards, 'aliases'])
        router.delete(':id', [controllers.Cards, 'removeAlias'])
      })
      .prefix('card-aliases')
      .as('cardAliases')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.CARDS_AUDIT] }),
      ])

    /* One list's answer, not the dictionary's; see CardManager.assignSlot. */
    router
      .group(() => {
        router.post('/', [controllers.Cards, 'assignSlot'])
      })
      .prefix('card-slots')
      .as('cardSlots')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.CARDS_AUDIT] }),
      ])

    router
      .group(() => {
        router.get('/', [controllers.Players, 'index'])
        // Before `:id`, which would otherwise swallow the literal path.
        router.get('years/:year', [controllers.Players, 'overview'])
        router.get(':id/insights', [controllers.Players, 'insights'])
        router.get(':id/years/:year', [controllers.Players, 'year'])
        router.get(':id', [controllers.Players, 'show'])
      })
      .prefix('players')
      .as('players')
      .use(middleware.publicCache({ shared: true }))

    /*
     * Split down the middle, which is what this prefix always needed.
     *
     * Who runs events, where and how often is a fact about the game, like a
     * tournament or a player: it belongs to the public half, and a reader
     * looking for somewhere to play should not need an account to find one.
     * The contact address and the outbound mailbox are a different thing
     * entirely, and stay behind a session and a permission each.
     */
    router
      .group(() => {
        router.get('/', [controllers.Organizers, 'index'])
        router.get(':id/season', [controllers.Organizers, 'season'])
        router.get(':id', [controllers.Organizers, 'show'])
      })
      .prefix('organizers')
      .as('organizers')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        // Its own route, and its own permission; see OrganizersController.
        router
          .get(':id/contact', [controllers.Organizers, 'contact'])
          .use(middleware.permission({ permissions: [PERMISSION_SLUGS.ORGANIZERS_CONTACT] }))
        // Writing is a second permission, not the same one: seeing an address
        // and sending a stranger a message are different acts.
        router
          .group(() => {
            router.get(':id/draft', [controllers.Organizers, 'draft'])
            router.post(':id/send', [controllers.Organizers, 'send'])
            router.post(':id/emails/:emailId/outcome', [controllers.Organizers, 'outcome'])
          })
          .use(middleware.permission({ permissions: [PERMISSION_SLUGS.ORGANIZERS_WRITE_TO] }))
      })
      .prefix('organizers')
      .as('organizers_contact')
      .use(middleware.auth())

    /*
     * Reading is public and writing is not, so the gate is on the routes rather
     * than on the group: when a ban takes effect is a fact about the format,
     * and it is what cuts a set into the periods every meta page filters by.
     */
    router
      .group(() => {
        router.get('/', [controllers.FormatChanges, 'index'])
        // Before `:id`, which would otherwise swallow it.
        router.get('impact', [controllers.FormatChanges, 'impact'])
        router.get(':id', [controllers.FormatChanges, 'show'])

        router
          .group(() => {
            router.post('/', [controllers.FormatChanges, 'store'])
            router.put(':id', [controllers.FormatChanges, 'update'])
            router.delete(':id', [controllers.FormatChanges, 'destroy'])
          })
          .use([
            middleware.auth(),
            middleware.permission({ permissions: [PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE] }),
          ])
      })
      .prefix('format-changes')
      .as('format_changes')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        router.get('deck-scores', [controllers.Meta, 'deckScores'])
        router.get('deck-cards', [controllers.Meta, 'deckCards'])
        router.get('deck-suggestion', [controllers.Meta, 'deckSuggestion'])
        router.get('deck-trend', [controllers.Meta, 'deckTrend'])
        router.get('deck-matchups', [controllers.Meta, 'deckMatchups'])
        router.get('deck-pilots', [controllers.Meta, 'deckPilots'])
        router.get('field', [controllers.Meta, 'field'])
        router.get('field-deck', [controllers.Meta, 'fieldDeck'])
        // A POST because the export rides in the body; nothing is stored.
        router.post('practice', [controllers.Meta, 'practice'])
        router.get('card-meta', [controllers.Meta, 'cardMeta'])
        router.get('compare', [controllers.Meta, 'compare'])
        router.get('split', [controllers.Meta, 'split'])
        router.get('card-highlights', [controllers.Meta, 'cardHighlights'])
        router.get('matchups', [controllers.Meta, 'matchups'])
        router.get('coverage', [controllers.Meta, 'coverage'])
        router.get('windows', [controllers.Windows, 'index'])
      })
      .prefix('meta')
      .as('meta')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        router.get('/', [controllers.Weekly, 'index'])
        router.get('report', [controllers.Weekly, 'show'])
        router.get('pulse', [controllers.Weekly, 'pulse'])
        router.get('archetype', [controllers.Weekly, 'archetype'])
      })
      .prefix('weeks')
      .as('weeks')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        router.get('/', [controllers.Search, 'index'])
      })
      .prefix('search')
      .as('search')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        router.get('/', [controllers.Explore, 'index'])
      })
      .prefix('explore')
      .as('explore')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        router.get('art', [controllers.Cards, 'art'])
        router.get('sets', [controllers.Cards, 'sets'])
        router.get('facets', [controllers.Cards, 'facets'])
        router.get('catalog-index', [controllers.Cards, 'catalogIndex'])
        router.get('search', [controllers.Cards, 'search'])
        // Gated on its own: the catalog is for everyone, what failed to import
        // is for whoever can do something about it. Both carry `auth()` here
        // rather than inheriting it, because the group no longer has one.
        router
          .get('unresolved', [controllers.Cards, 'unresolved'])
          .use([
            middleware.auth(),
            middleware.permission({ permissions: [PERMISSION_SLUGS.CARDS_AUDIT] }),
          ])
        // Whoever can see what failed to resolve is who can say what it was.
        router
          .post('aliases', [controllers.Cards, 'alias'])
          .use([
            middleware.auth(),
            middleware.permission({ permissions: [PERMISSION_SLUGS.CARDS_AUDIT] }),
          ])
        router.get(':id/prices', [controllers.Cards, 'prices'])
        router.get(':id/printings', [controllers.Cards, 'printings'])
        router.get(':id/neighbours', [controllers.Cards, 'neighbours'])
        // After its own sub-paths, so `prices` is never read as an id.
        router.get(':id', [controllers.Cards, 'show'])
        router.get('/', [controllers.Cards, 'index'])
      })
      .prefix('cards')
      .as('cards')
      // Not shared, unlike the other public groups: the list and the index count
      // the signed-in reader's own copies and loans.
      .use(middleware.publicCache())

    router
      .group(() => {
        router.get('rates', [controllers.Prices, 'rates'])
      })
      .prefix('prices')
      .as('prices')

    // Two columns per row for every row there is, so the frontend can write a
    // sitemap without paging through the list endpoints a hundred rows at a
    // time. Public like everything it describes.
    router
      .group(() => {
        router.get('/', [controllers.Sitemap, 'index'])
        // Before the parameter, or `archetypes` would be read as a resource name.
        router.get('archetypes', [controllers.Sitemap, 'archetypes'])
        router.get(':resource', [controllers.Sitemap, 'show'])
      })
      .prefix('sitemap')
      .as('sitemap')
      .use(middleware.publicCache({ shared: true }))

    // The publisher's own announcements, republished. Nothing here says
    // anything about anyone's data, so there is nothing to gate.
    router
      .group(() => {
        router.get('/', [controllers.Articles, 'index'])
      })
      .prefix('articles')
      .as('articles')
      .use(middleware.publicCache({ shared: true }))

    router
      .group(() => {
        router.get('base-archetypes', [controllers.Entries, 'baseArchetypes'])
        // Before `:id`, which would otherwise swallow it.
        router.get('summary', [controllers.Entries, 'summary'])
        router.get('/', [controllers.Entries, 'index'])
        router.get(':id', [controllers.Entries, 'show'])
      })
      .prefix('entries')
      .as('entries')
      .use(middleware.publicCache({ shared: true }))

    // Signed by Discord instead of by a session; see DiscordController.
    router
      .group(() => {
        router.post('interactions', [controllers.Discord, 'interactions'])
      })
      .prefix('discord')
      .as('discord')

    // No permission of its own, and no session either: what changed in the app
    // is for whoever uses it, and there is nobody who should be shown a
    // different history of it.
    router
      .group(() => {
        router.get('latest', [controllers.Releases, 'latest'])
        router.get('/', [controllers.Releases, 'index'])
      })
      .prefix('releases')
      .as('releases')
      .use(middleware.publicCache({ shared: true }))

    // About the app, so administrative by the rule above, and public anyway:
    // an uptime monitor has no account to sign in with. What it answers is
    // limited to that - see StatusManager. Not cached, deliberately.
    router
      .group(() => {
        router.get('/', [controllers.Status, 'show'])
      })
      .prefix('status')
      .as('status')

    /*
     * A collection and its loans are one person's own data, so there is no
     * permission to hold: the session is the authorisation, and every query in
     * the managers is scoped to it rather than to anything in the request.
     */
    router
      .group(() => {
        router.get('/', [controllers.Collection, 'index'])
        router.get('owned', [controllers.Collection, 'owned'])
        router.get('summary', [controllers.Collection, 'summary'])
        router.post('coverage', [controllers.Collection, 'coverage'])
        router.get('cards/:id', [controllers.Collection, 'forCard'])
        router.post('/', [controllers.Collection, 'store'])
        router.put('printings/:id', [controllers.Collection, 'setPrinting'])
        router.put(':id', [controllers.Collection, 'update'])
        router.delete(':id', [controllers.Collection, 'destroy'])
      })
      .prefix('collection')
      .as('collection')
      .use(middleware.auth())

    /*
     * Wishes are one person's own, like the collection they are held against.
     */
    router
      .group(() => {
        router.get('/', [controllers.Wishlist, 'index'])
        router.get('cards/:id', [controllers.Wishlist, 'forCard'])
        router.get('share', [controllers.Wishlist, 'shareState'])
        router.post('share', [controllers.Wishlist, 'share'])
        router.put('/', [controllers.Wishlist, 'set'])
        router.post('many', [controllers.Wishlist, 'addMany'])
        router.delete('complete', [controllers.Wishlist, 'clearComplete'])
        router.get('goals', [controllers.Wishlist, 'goals'])
        router.post('goals', [controllers.Wishlist, 'storeGoal'])
        router.get('goals/:id/missing', [controllers.Wishlist, 'goalMissing'])
        router.delete('goals/:id', [controllers.Wishlist, 'destroyGoal'])
        router.put(':id', [controllers.Wishlist, 'update'])
        router.delete(':id', [controllers.Wishlist, 'destroy'])
      })
      .prefix('wishlist')
      .as('wishlist')
      .use(middleware.auth())

    /*
     * Anybody may write, and read what was published. Only the votes need an account, and
     * what readers actually wrote needs the permission.
     */
    router
      .group(() => {
        router.get('/', [controllers.Feedback, 'index'])
        router.post('/', [controllers.Feedback, 'store']).use(throttleFeedback)
        router.put(':id/vote', [controllers.Feedback, 'vote']).use(middleware.auth())
        router
          .group(() => {
            router.get('received', [controllers.Feedback, 'received'])
            router.put(':id', [controllers.Feedback, 'answer'])
            router.delete(':id', [controllers.Feedback, 'destroy'])
          })
          .use([
            middleware.auth(),
            middleware.permission({ permissions: [PERMISSION_SLUGS.FEEDBACK_MANAGE] }),
          ])
      })
      .prefix('feedback')
      .as('feedback')

    /*
     * The Instagram page. The slides of a post are open to whoever knows its key, because
     * the pictures drawn from them are fetched by Instagram; the rest is for who runs it.
     */
    router
      .group(() => {
        router.get('slides/:key', [controllers.Social, 'slides'])
        router
          .group(() => {
            router.get('/', [controllers.Social, 'index'])
            router.post('posts', [controllers.Social, 'write'])
            router.post('days/publish', [controllers.Social, 'publishDay'])
            router.put('posts/:id', [controllers.Social, 'answer'])
            router.post('posts/:id/publish', [controllers.Social, 'publish'])
            router.put('account', [controllers.Social, 'connect'])
            router.delete('account', [controllers.Social, 'disconnect'])
            router.put('channel', [controllers.Social, 'connectChannel'])
            router.delete('channel', [controllers.Social, 'disconnectChannel'])
          })
          .use([
            middleware.auth(),
            middleware.permission({ permissions: [PERMISSION_SLUGS.SOCIAL_MANAGE] }),
          ])
      })
      .prefix('social')
      .as('social')

    /* What a reader keeps an eye on, and the mail about it: theirs alone. */
    router
      .group(() => {
        router.get('/', [controllers.Following, 'index'])
        router.get('choices', [controllers.Following, 'choices'])
        router.put('me', [controllers.Following, 'claimPlayer'])
        router.put('players', [controllers.Following, 'followPlayer'])
        router.put('decks', [controllers.Following, 'followDeck'])
        router.put('weekly-mail', [controllers.Following, 'weeklyMail'])
      })
      .prefix('following')
      .as('following')
      .use(middleware.auth())

    router
      .group(() => {
        router.post('unsubscribe', [controllers.Following, 'unsubscribe'])
      })
      .prefix('weekly-mail')
      .as('weekly_mail')
      .use(throttleUnsubscribe)

    /*
     * Saved lists are private; reading a pasted one and opening a shared link
     * are not, and neither is cached - a withdrawn link has to stop working the
     * moment it is withdrawn, and an analysis is a POST anyway.
     */
    router
      .group(() => {
        router.get('/', [controllers.Decks, 'index'])
        router.get(':id', [controllers.Decks, 'show'])
        router.post('/', [controllers.Decks, 'store'])
        router.put(':id', [controllers.Decks, 'update'])
        router.post(':id/share', [controllers.Decks, 'share'])
        router.delete(':id', [controllers.Decks, 'destroy'])
      })
      .prefix('saved-decks')
      .as('saved_decks')
      .use(middleware.auth())

    router
      .group(() => {
        router.post('analyze', [controllers.Decks, 'analyze'])
        router.get('shared/:token', [controllers.Decks, 'shared'])
      })
      .prefix('decks')
      .as('decks')

    // The ladder the "and above" filter reads, kept by whoever may order it.
    router
      .group(() => {
        router.get('/', [controllers.EventLevels, 'index'])
        router.put('/', [controllers.EventLevels, 'update'])
      })
      .prefix('event-levels')
      .as('event_levels')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.EVENT_LEVELS_MANAGE] }),
      ])

    // Open to anybody holding the link, like a shared list, and never cached.
    router
      .group(() => {
        router.get('shared/:token', [controllers.Wishlist, 'shared'])
        router.get('shared/:token/goals/:id', [controllers.Wishlist, 'sharedGoalMissing'])
      })
      .prefix('wishlists')
      .as('wishlists')

    router
      .group(() => {
        router.get('/', [controllers.Loans, 'index'])
        router.get('counterparts', [controllers.Loans, 'counterparts'])
        router.post('/', [controllers.Loans, 'store'])
        router.patch(':id', [controllers.Loans, 'update'])
        router.post(':id/returned', [controllers.Loans, 'returned'])
        router.post(':id/disown', [controllers.Loans, 'disown'])
      })
      .prefix('loans')
      .as('loans')
      .use(middleware.auth())

    /*
     * Behind the permission that already means "you may look at the membership":
     * a count of sign-ins says nothing a user list does not, and inventing a
     * permission of its own would be a second thing to grant for the same trust.
     */
    router
      .group(() => {
        router.get('/', [controllers.Usage, 'index'])
        router.get('errors', [controllers.ErrorReports, 'index'])
        router.put('errors/:id/resolve', [controllers.ErrorReports, 'resolve'])
      })
      .prefix('usage')
      .as('usage')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.USAGE_VIEW] }),
      ])

    router
      .group(() => {
        router.get('/', [controllers.SignIns, 'index'])
      })
      .prefix('sign-ins')
      .as('sign_ins')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.USERS_VIEW] }),
      ])

    router
      .group(() => {
        router.get('definitions', [controllers.Jobs, 'definitions'])
        router.get('active', [controllers.Jobs, 'active'])
        router.post('dispatch', [controllers.Jobs, 'dispatch'])
        router.post('dismiss/:jobId', [controllers.Jobs, 'dismiss'])
        router.get('schedules', [controllers.Jobs, 'indexSchedules'])
        router.post('schedules', [controllers.Jobs, 'storeSchedule'])
        router.delete('schedules/:id', [controllers.Jobs, 'destroySchedule'])
      })
      .prefix('jobs')
      .as('jobs')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.JOBS_VIEW] }),
      ])
  })
  .prefix('/api/v1')

openTransactionsLast(api)
