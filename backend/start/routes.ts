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
        router.post('signup', [controllers.NewAccount, 'store'])
        router.post('login', [controllers.AccessTokens, 'store'])
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('profile', [controllers.Profile, 'show'])
        router.post('logout', [controllers.AccessTokens, 'destroy'])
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
  })
  .prefix('/api/v1')
