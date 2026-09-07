import type FormatChange from '#models/format_change'
import { FORMAT_CHANGE_READ_FIELDS } from '#models/format_change'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class FormatChangeTransformer extends BaseTransformer<FormatChange> {
  toObject() {
    const card = this.resource.card

    return {
      ...this.pick(this.resource, FORMAT_CHANGE_READ_FIELDS),
      /*
       * The printing itself, not only its id.
       *
       * `cardName` is what the announcement wrote - "Cad Bane", "Boba Fett" -
       * and the catalog holds several of each. Without the subtitle and the
       * type a reader cannot be shown the card that was actually suspended, and
       * a leader would be drawn in a portrait frame it does not fit.
       */
      card: card
        ? {
            id: card.id,
            name: card.name,
            subtitle: card.subtitle,
            type: card.type,
            set: card.set,
            number: card.number,
          }
        : null,
    }
  }
}
