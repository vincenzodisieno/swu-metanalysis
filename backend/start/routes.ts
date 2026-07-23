import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
import { PERMISSION_SLUGS } from '#constants/permissions'

router.get('/', () => {
  return { hello: 'world' }
})

router
  .group(() => {
    router
      .group(() => {
        router.post('signup', [controllers.Auth, 'signup'])
        router.post('login', [controllers.Auth, 'login'])
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('profile', [controllers.Auth, 'profile'])
        router.post('logout', [controllers.Auth, 'logout'])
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
        router.get(':id', [controllers.Tournaments, 'show'])
      })
      .prefix('tournaments')
      .as('tournaments')
      .use(middleware.auth())
  })
  .prefix('/api/v1')
