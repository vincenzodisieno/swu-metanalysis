import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'
import { DECKLIST_MAX_LENGTH } from '#constants/decklist'

const source = () => vine.string().trim().minLength(1).maxLength(DECKLIST_MAX_LENGTH)
const name = () => vine.string().trim().minLength(1).maxLength(120)

/** A pasted list, read against the scope the reader is looking at. */
export const analyzeDeckValidator = vine.create({
  ...listQueryFields,
  source: source(),
})

export const createSavedDeckValidator = vine.create({ name: name(), source: source() })

/** Either half, or both: renaming a list is not re-pasting it. */
export const updateSavedDeckValidator = vine.create({
  name: name().optional(),
  source: source().optional(),
})

export const shareSavedDeckValidator = vine.create({ shared: vine.boolean() })

/** The scope a saved list is read in, carried in the query like every other report. */
export const savedDeckScopeValidator = vine.create({ ...listQueryFields })
