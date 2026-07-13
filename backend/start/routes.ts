/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'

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
      .use([middleware.auth(), middleware.permission({ permissions: ['roles.manage'] })])

    router
      .group(() => {
        router.get('/', [controllers.Permissions, 'index'])
        router.get(':id', [controllers.Permissions, 'show'])
        router.post('/', [controllers.Permissions, 'store'])
        router.put(':id', [controllers.Permissions, 'update'])
        router.delete(':id', [controllers.Permissions, 'destroy'])
      })
      .prefix('permissions')
      .as('permissions')
      .use([middleware.auth(), middleware.permission({ permissions: ['roles.manage'] })])

    router
      .group(() => {
        router
          .group(() => {
            router.get('/', [controllers.Users, 'index'])
            router.get(':id', [controllers.Users, 'show'])
          })
          .use(middleware.permission({ permissions: ['users.view'] }))

        router
          .group(() => {
            router.post('/', [controllers.Users, 'store'])
            router.put(':id', [controllers.Users, 'update'])
            router.delete(':id', [controllers.Users, 'destroy'])
          })
          .use(middleware.permission({ permissions: ['users.manage'] }))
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
      .use([middleware.auth(), middleware.permission({ permissions: ['jobs.view'] })])
  })
  .prefix('/api/v1')
