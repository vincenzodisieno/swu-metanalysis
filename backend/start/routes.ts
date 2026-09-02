import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
import { PERMISSION_SLUGS } from '#constants/permissions'
import { throttleAuth, throttleRecovery } from '#start/limiter'

router.get('/', () => {
  return { hello: 'world' }
})

router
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
        router.get(':id', [controllers.Tournaments, 'show'])
      })
      .prefix('tournaments')
      .as('tournaments')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('/', [controllers.Players, 'index'])
        router.get(':id', [controllers.Players, 'show'])
      })
      .prefix('players')
      .as('players')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('/', [controllers.Organizers, 'index'])
        router.get(':id', [controllers.Organizers, 'show'])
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
      .as('organizers')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('/', [controllers.FormatChanges, 'index'])
        router.get(':id', [controllers.FormatChanges, 'show'])
        router.post('/', [controllers.FormatChanges, 'store'])
        router.put(':id', [controllers.FormatChanges, 'update'])
        router.delete(':id', [controllers.FormatChanges, 'destroy'])
      })
      .prefix('format-changes')
      .as('format_changes')
      .use([
        middleware.auth(),
        middleware.permission({ permissions: [PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE] }),
      ])

    router
      .group(() => {
        router.get('deck-scores', [controllers.Meta, 'deckScores'])
        router.get('deck-cards', [controllers.Meta, 'deckCards'])
        router.get('deck-trend', [controllers.Meta, 'deckTrend'])
        router.get('deck-matchups', [controllers.Meta, 'deckMatchups'])
        router.get('card-meta', [controllers.Meta, 'cardMeta'])
        router.get('card-highlights', [controllers.Meta, 'cardHighlights'])
        router.get('matchups', [controllers.Meta, 'matchups'])
      })
      .prefix('meta')
      .as('meta')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('art', [controllers.Cards, 'art'])
        router.get('sets', [controllers.Cards, 'sets'])
        router.get('search', [controllers.Cards, 'search'])
        // Gated on its own: the catalog is for everyone, what failed to import
        // is for whoever can do something about it.
        router
          .get('unresolved', [controllers.Cards, 'unresolved'])
          .use(middleware.permission({ permissions: [PERMISSION_SLUGS.CARDS_AUDIT] }))
        // Whoever can see what failed to resolve is who can say what it was.
        router
          .post('aliases', [controllers.Cards, 'alias'])
          .use(middleware.permission({ permissions: [PERMISSION_SLUGS.CARDS_AUDIT] }))
        router.get(':id/prices', [controllers.Cards, 'prices'])
        router.get(':id/printings', [controllers.Cards, 'printings'])
        router.get('/', [controllers.Cards, 'index'])
      })
      .prefix('cards')
      .as('cards')
      .use(middleware.auth())

    // No permission of its own: the news is the one page here that says nothing
    // about anyone's data, and gating it would only mean a section of the app
    // that exists for some accounts and not others for no reason anyone could
    // name.
    router
      .group(() => {
        router.get('/', [controllers.Articles, 'index'])
      })
      .prefix('articles')
      .as('articles')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('base-archetypes', [controllers.Entries, 'baseArchetypes'])
        router.get('/', [controllers.Entries, 'index'])
        router.get(':id', [controllers.Entries, 'show'])
      })
      .prefix('entries')
      .as('entries')
      .use(middleware.auth())

    // Auth like everything else, and no permission of its own: what changed in
    // the app is for whoever uses it, and there is nobody with an account here
    // who should be shown a different history of it.
    router
      .group(() => {
        router.get('latest', [controllers.Releases, 'latest'])
        router.get('/', [controllers.Releases, 'index'])
      })
      .prefix('releases')
      .as('releases')
      .use(middleware.auth())

    /*
     * A collection and its loans are one person's own data, so there is no
     * permission to hold: the session is the authorisation, and every query in
     * the managers is scoped to it rather than to anything in the request.
     */
    router
      .group(() => {
        router.get('/', [controllers.Collection, 'index'])
        router.get('owned', [controllers.Collection, 'owned'])
        router.get('cards/:id', [controllers.Collection, 'forCard'])
        router.post('/', [controllers.Collection, 'store'])
        router.put('printings/:id', [controllers.Collection, 'setPrinting'])
        router.put(':id', [controllers.Collection, 'update'])
        router.delete(':id', [controllers.Collection, 'destroy'])
      })
      .prefix('collection')
      .as('collection')
      .use(middleware.auth())

    router
      .group(() => {
        router.get('/', [controllers.Loans, 'index'])
        router.get('people', [controllers.Loans, 'people'])
        router.post('/', [controllers.Loans, 'store'])
        router.post(':id/returned', [controllers.Loans, 'returned'])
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
