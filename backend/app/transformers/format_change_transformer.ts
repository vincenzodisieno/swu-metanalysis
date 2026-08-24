import type FormatChange from '#models/format_change'
import { FORMAT_CHANGE_READ_FIELDS } from '#models/format_change'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class FormatChangeTransformer extends BaseTransformer<FormatChange> {
  toObject() {
    return this.pick(this.resource, FORMAT_CHANGE_READ_FIELDS)
  }
}
