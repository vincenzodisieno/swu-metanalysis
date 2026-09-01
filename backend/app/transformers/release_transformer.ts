import type Release from '#models/release'
import { RELEASE_READ_FIELDS } from '#models/release'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class ReleaseTransformer extends BaseTransformer<Release> {
  toObject() {
    return this.pick(this.resource, RELEASE_READ_FIELDS)
  }
}
