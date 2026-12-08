import vine from '@vinejs/vine'
import { listQueryFields } from '#validators/common'
import { META_CUTS, META_DIMENSIONS } from '#constants/meta'
import { TREND_BUCKETS } from '#managers/meta_manager'

export const deckSuggestionValidator = vine.create({
  ...listQueryFields,
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})

export const deckCardsValidator = vine.create({
  ...listQueryFields,
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
  /**
   * Restricts every number in the report to the matches played against this one
   * archetype. Both halves or neither: half an archetype names no opponent, and
   * silently ignoring a lone leader would answer a question nobody asked.
   */
  oppLeader: vine.string().trim().minLength(1).optional().requiredIfExists('oppBase'),
  oppBase: vine.string().trim().minLength(1).optional().requiredIfExists('oppLeader'),
  /**
   * One list left out of every number, for the page that holds that list
   * against its archetype: counted in, it is part of what it is compared with,
   * and a card only it plays reads as "played by a few lists".
   */
  excludeEntry: vine.number().withoutDecimals().positive().optional(),
})

export const deckScoresValidator = vine.create({
  ...listQueryFields,
  /** Which grain the ranking is grouped at; see META_DIMENSIONS. */
  dimension: vine.enum(META_DIMENSIONS).optional(),
})

export const coverageValidator = vine.create({
  ...listQueryFields,
})

export const deckMatchupsValidator = vine.create({
  ...listQueryFields,
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})

export const matchupsValidator = vine.create({
  ...listQueryFields,
  /** The same axes the standings take; see META_DIMENSIONS. */
  dimension: vine.enum(META_DIMENSIONS).optional(),
  /**
   * Optional cut of the matrix, most played archetypes first. Omitted, the
   * matrix covers every leader and base pair on record.
   */
  limit: vine.number().positive().withoutDecimals().min(4).optional(),
})

export const cardMetaValidator = vine.create({
  ...listQueryFields,
  cardId: vine.number().positive().withoutDecimals(),
})

export const cardHighlightsValidator = vine.create({
  ...listQueryFields,
  /** How long each shortlist is. Omitted, the manager's own default applies. */
  limit: vine.number().positive().withoutDecimals().min(1).max(20).optional(),
})

export const deckTrendValidator = vine.create({
  ...listQueryFields,
  bucket: vine.enum(TREND_BUCKETS).optional(),
  /**
   * How many archetypes to chart, meta rank first. Omitted, every archetype in
   * scope comes back: the page reveals them as the reader scrolls rather than
   * asking for another page, so it needs the whole ranking up front.
   */
  limit: vine.number().positive().withoutDecimals().min(1).optional(),
})

export const compareScopesValidator = vine.create({
  ...listQueryFields,
  /**
   * The second scope, encoded exactly like the first.
   *
   * A second parameter rather than two halves of one object: both sides are
   * ordinary list queries, and every page that builds one already knows how to
   * spell it.
   */
  qb: vine.string().optional(),
  dimension: vine.enum(META_DIMENSIONS).optional(),
})

export const splitValidator = vine.create({
  ...listQueryFields,
  cut: vine.enum(META_CUTS).optional(),
})

/**
 * The field a reader expects, as the `field` parameter carries it once parsed.
 *
 * Bounded so a link cannot ask for a field of a thousand named decks: forty is
 * already more than any tournament has archetypes worth naming.
 */
export const fieldSpecValidator = vine.create({
  decks: vine
    .array(
      vine.object({
        leader: vine.string().trim().minLength(1),
        base: vine.string().trim().minLength(1),
        weight: vine.number().min(0).max(100),
      })
    )
    .maxLength(40),
  rest: vine.boolean(),
})

export const fieldValidator = vine.create({
  ...listQueryFields,
  /** A FieldSpec as JSON; absent, the field is the scope's own. */
  field: vine.string().trim().maxLength(8000).optional(),
  /** Reads the field from this country's events instead; see countryScope. */
  fieldCountry: vine.string().trim().minLength(1).maxLength(100).optional(),
})

/** A Karabast deck's opponent-stats export, read against the field; see PracticeManager. */
export const practiceValidator = vine.create({
  ...listQueryFields,
  field: vine.string().trim().maxLength(8000).optional(),
  fieldCountry: vine.string().trim().minLength(1).maxLength(100).optional(),
  /** The reader's deck, for its own figures at the scope's events; the games need none. */
  leader: vine.string().trim().minLength(1).optional(),
  base: vine.string().trim().minLength(1).optional(),
  csv: vine.string().maxLength(200_000),
})

export const fieldDeckValidator = vine.create({
  ...listQueryFields,
  field: vine.string().trim().maxLength(8000).optional(),
  fieldCountry: vine.string().trim().minLength(1).maxLength(100).optional(),
  leader: vine.string().trim().minLength(1),
  base: vine.string().trim().minLength(1),
})
