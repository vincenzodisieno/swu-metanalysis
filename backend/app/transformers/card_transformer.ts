import type Card from '#models/card'
import { CARD_READ_FIELDS } from '#models/card'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class CardTransformer extends BaseTransformer<Card> {
  toObject() {
    return this.pick(this.resource, CARD_READ_FIELDS)
  }
}
