import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import JobManager from '#managers/job_manager'

/**
 * Applies the schedules declared in `#constants/schedules`.
 *
 * Run by the container entrypoint on every start, for the same reason
 * `release:sync` is: a cadence that lives only in the production database is a
 * cadence nobody can read, review or rebuild. Idempotent - re-running it moves
 * what changed and leaves the rest alone.
 *
 * It never exits non-zero. The entrypoint runs under `set -e`, and a schedule
 * that failed to apply is not worth refusing to start the API over: the numbers
 * go stale, which is visible, instead of the site going down, which is worse.
 */
export default class SyncSchedules extends BaseCommand {
  static commandName = 'schedules:sync'
  static description = 'Apply the job schedules the repository declares'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({
    description: 'Also delete schedules of known jobs that this repository no longer declares',
  })
  declare prune: boolean

  async run() {
    try {
      const result = await new JobManager().syncSchedules(this.prune === true)

      this.logger.info(
        `schedules: ${result.applied.length} applied` +
          (result.removed.length ? `, ${result.removed.length} removed` : '')
      )
      for (const id of result.removed) this.logger.info(`  removed ${id}`)
    } catch (error) {
      this.logger.error(
        `could not sync the schedules: ${error instanceof Error ? error.message : error}`
      )
    }
  }
}
