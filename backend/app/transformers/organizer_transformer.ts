import type Organizer from '#models/organizer'
import { ORGANIZER_READ_FIELDS } from '#models/organizer'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class OrganizerTransformer extends BaseTransformer<Organizer> {
  toObject() {
    return {
      ...this.pick(this.resource, ORGANIZER_READ_FIELDS),
      tournaments: Number(this.resource.$extras.tournamentCount ?? 0),
      withoutStandings: Number(this.resource.$extras.withoutStandings ?? 0),
    }
  }
}
