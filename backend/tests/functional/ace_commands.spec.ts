import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

const run = promisify(execFile)

/**
 * In a process of its own, because here the application is already started, which is
 * exactly what hides the mistake: ace loads every command before starting anything, so an
 * import that needs the database or a validation rule from it stops `release:sync` and
 * `schedules:sync`, and with them the container of every deploy.
 */
test('every ace command can be loaded before the application starts', async ({ assert }) => {
  const { stdout } = await run(process.execPath, ['ace.js', 'list'], {
    cwd: app.makePath(),
    env: { ...process.env, NO_COLOR: '1' },
  })

  assert.include(stdout, 'release:sync')
  assert.include(stdout, 'schedules:sync')
})
