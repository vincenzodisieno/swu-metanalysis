import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'organizer_emails'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      /*
       * What they answered, recorded by hand.
       *
       * Null is "no reply yet", which is a real third state and not a missing
       * value: most of these will never be answered, and treating silence as a
       * refusal would stop anyone from ever asking again.
       */
      table.string('outcome').nullable()
      table.timestamp('answered_at').nullable()

      // The import fired when they said yes, so the page can link to it and a
      // second click cannot start a second one.
      table.string('reimport_job_id').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('outcome')
      table.dropColumn('answered_at')
      table.dropColumn('reimport_job_id')
    })
  }
}
