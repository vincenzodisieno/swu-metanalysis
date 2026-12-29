import { DateTime } from 'luxon'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type { QueryContext } from '#managers/read_manager'
import FormatChange from '#models/format_change'
import Card from '#models/card'
import BaseManager from '#managers/base_manager'
import { search } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import transactionService from '#services/transaction_service'
import type { FormatPeriod } from '#constants/format_changes'
import { createFormatChangeValidator, updateFormatChangeValidator } from '#validators/format_change'
import MetaManager from '#managers/meta_manager'
import type { ListFilter } from '#constants/list_query'

/** How many archetypes a before-and-after names before it stops being a summary. */
const IMPACT_LIMIT = 8

export default class FormatChangeManager extends BaseManager<
  typeof FormatChange,
  typeof createFormatChangeValidator,
  typeof updateFormatChangeValidator
> {
  protected model = FormatChange
  protected filters = [search<typeof FormatChange>(['card_name'])]
  protected createValidator = createFormatChangeValidator
  protected updateValidator = updateFormatChangeValidator

  protected modifiers: ModifierMap = {
    format: { column: 'format', operators: ['eq', 'in'], sortable: true },
    kind: { column: 'kind', operators: ['eq', 'in'], sortable: true },
    cardName: { column: 'card_name', operators: ['contains'], sortable: true },
    effectiveOn: { column: 'effective_on', operators: ['gte', 'lte', 'between'], sortable: true },
  }

  /** Newest first: the change anyone is looking for is almost always the last one. */
  protected defaultSort: ListSort[] = [{ field: 'effectiveOn', direction: 'desc' }]

  /**
   * The card is looked up rather than picked, and a miss is not an error.
   *
   * A change is announced in prose, and the name in it is what someone types
   * here. Resolving it links the row to the catalog when the spelling matches;
   * failing to resolve it still records that the change happened, which is the
   * part the periods are built from. Refusing the row over a name the catalog
   * does not know yet - a card banned the week it was spoiled - would lose the
   * fact to protect a foreign key.
   */
  private async resolve(cardName: string): Promise<number | null> {
    const trx = transactionService.getTransaction()
    const matches = await Card.query({ client: trx }).whereILike('name', cardName).limit(2)

    // Ambiguous stays unresolved. Several printings share a name - there are
    // four Boba Fetts - and picking whichever the index returned first would
    // attach the row to a card nobody named, which reads as a fact rather than
    // as the guess it is.
    return matches.length === 1 ? matches[0].id : null
  }

  /**
   * The printing this change is about, where it is known.
   *
   * Preloaded on every context because it is what a reader is shown: the
   * announcement writes "Cad Bane" and the catalog holds four of them, so the
   * name alone cannot draw a picture or say whether it was a leader.
   */
  protected preload(
    query: ModelQueryBuilderContract<typeof FormatChange, FormatChange>,
    context: QueryContext
  ) {
    return super.preload(query, context).preload('card')
  }

  async create(payload: Record<string, unknown>) {
    const row = await super.create(payload)
    row.cardId = await this.resolve(row.cardName)
    await row.useTransaction(transactionService.getTransaction()).save()
    return row
  }

  async update(id: number | string, payload: Record<string, unknown>) {
    const before = await this.get(id)
    const known = before.cardId
    const named = before.cardName

    const row = await super.update(id, payload)
    const found = await this.resolve(row.cardName)

    /*
     * A link already made survives an edit that did not touch the name.
     *
     * `resolve` refuses an ambiguous name on purpose, and most of these names
     * are ambiguous - so re-resolving on every save would quietly throw away
     * the printing the seeder identified by set and number, the moment somebody
     * fixed a typo in the note.
     */
    row.cardId = found ?? (row.cardName === named ? known : null)
    await row.useTransaction(transactionService.getTransaction()).save()
    return row
  }

  /**
   * The stretches of time in which the legal pool did not move.
   *
   * Built by cutting each set's own span at every change that lands inside it,
   * per format. A set with no change is one period and reads exactly as the set
   * filter always did; a set cut by a ban is two, and the reader can ask about
   * either half instead of averaging a metagame that changed underneath them.
   *
   * The span comes from the tournaments actually on record rather than from a
   * release date nobody stores: the question being answered is "which events
   * belong together", and the events are the only thing that knows.
   */
  /**
   * What a change did to the metagame, read off the two stretches it separates.
   *
   * The comparison is not "the month before against the month after": it is the
   * period the change closed against the period it opened, which is the only
   * pair of windows in which the legal pool was constant. A fixed number of days
   * either side would straddle whatever else happened in them.
   *
   * Null where the change did not cut anything - one announced before the set it
   * belongs to had been played, or after the last event on record - because then
   * there is no "after" to compare with yet.
   */
  async impact(
    format: string,
    effectiveOn: string
  ): Promise<{
    before: { from: string; to: string }
    after: { from: string; to: string; open: boolean }
    archetypes: {
      leader: string
      base: string
      aspect: string
      /** Its relevance as each stretch ended; null where nobody registered it. */
      beforePercentage: number | null
      afterPercentage: number | null
      /** Points of relevance gained or lost, counting an absence as zero. */
      delta: number
    }[]
  } | null> {
    const periods = await this.periods()
    const own = periods
      .filter((period) => period.format === format)
      .sort((a, b) => a.from.localeCompare(b.from))

    const index = own.findIndex((period) => period.from === effectiveOn)
    if (index < 1) return null

    const before = own[index - 1]
    const after = own[index]

    const meta = new MetaManager()
    const scopeFor = (from: string, to: string): ListFilter[] => [
      { field: 'format', operator: 'eq', value: format },
      { field: 'date', operator: 'between', value: [from, to] },
    ]

    const [was, now] = await Promise.all([
      meta.getDeckScores(scopeFor(before.from, before.to)),
      meta.getDeckScores(scopeFor(after.from, after.to)),
    ])

    const byKey = new Map<string, { leader: string; base: string; aspect: string }>()
    const relevanceOf = (rows: typeof was) =>
      new Map(
        rows.map((deck) => {
          const key = `${deck.leader}||${deck.base}`
          byKey.set(key, { leader: deck.leader, base: deck.base, aspect: deck.aspect })
          return [key, deck.metaRelevance]
        })
      )

    const relevanceBefore = relevanceOf(was)
    const relevanceAfter = relevanceOf(now)

    const archetypes = [...byKey.entries()]
      .map(([key, deck]) => {
        const beforePercentage = relevanceBefore.get(key) ?? null
        const afterPercentage = relevanceAfter.get(key) ?? null
        /*
         * Absent counts as zero for the size of the move, and stays null for
         * the reading of it: a deck that appeared at 8% moved eight points and
         * should sort as such, while "8% from nothing" and "8% from 8%" are
         * different sentences and the page needs to be able to tell them.
         *
         * Sorting on a null-as-huge, which is what this did first, put every
         * half-percent deck that happened to miss one weekend above the
         * archetype that actually lost the format.
         */
        return {
          ...deck,
          beforePercentage,
          afterPercentage,
          delta: Math.round(((afterPercentage ?? 0) - (beforePercentage ?? 0)) * 100) / 100,
        }
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, IMPACT_LIMIT)

    return {
      before: { from: before.from, to: before.to },
      after: { from: after.from, to: after.to, open: after.open },
      archetypes,
    }
  }

  async periods(): Promise<FormatPeriod[]> {
    const trx = transactionService.getTransaction()

    const spans = await trx.rawQuery(
      `select format, "set",
              min(date)::text as first_day,
              max(date)::text as last_day
       from tournaments
       where "set" is not null and "set" <> ''
       group by format, "set"
       order by format, min(date)`
    )

    const changes = await FormatChange.query({ client: trx }).orderBy('effective_on', 'asc')

    const periods: FormatPeriod[] = []

    for (const span of spans.rows as Record<string, string>[]) {
      const { format, set } = span
      const first = span.first_day
      const last = span.last_day

      // Only the changes that fall strictly inside the span cut it. One landing
      // on the first day did not divide this set - it is why the set starts the
      // way it does, and a period before it would hold nothing.
      const inside = changes.filter((change) => {
        if (change.format !== format) return false
        const date = change.effectiveOn.toISODate()
        return !!date && date > first && date <= last
      })

      const cuts = [
        ...new Set(inside.map((change) => change.effectiveOn.toISODate() as string)),
      ].sort()

      if (cuts.length === 0) {
        periods.push({
          id: `${format}|${set}`,
          format,
          set,
          from: first,
          to: last,
          openedBy: null,
          open: false,
        })
        continue
      }

      /*
       * What opened the segment, not what set it belongs to.
       *
       * The picker only offers these once a format and a set are already chosen,
       * so repeating the set in every label would say nothing. What the reader is
       * actually choosing between is "before the ban" and "after it", and the
       * ban has a name - several, when one announcement took three cards.
       */
      const openedBy = (day: string) =>
        inside
          .filter((change) => change.effectiveOn.toISODate() === day)
          .map((change) => change.cardName)
          .join(', ')

      const bounds = [first, ...cuts, null]
      for (let index = 0; index < bounds.length - 1; index += 1) {
        const from = bounds[index]!
        const nextCut = bounds[index + 1]
        const to = nextCut ? previousDay(nextCut) : last
        periods.push({
          id: `${format}|${set}|${from}`,
          format,
          set,
          from,
          to,
          // The first segment was opened by the set itself, not by a change.
          openedBy: index === 0 ? null : openedBy(from),
          open: false,
        })
      }
    }

    /*
     * The last stretch of each format is still running.
     *
     * Nothing has ended it: no change came after it, and no set has replaced the
     * one it belongs to. Its `to` is the last event on record, which is a number
     * that grows every weekend - so it is marked, and the filter that reads it
     * asks for "from this day onwards" instead of freezing the fortnight that
     * happened to exist when somebody clicked.
     */
    const newest = new Map<string, string>()
    for (const period of periods) {
      const seen = newest.get(period.format)
      if (!seen || period.from > seen) newest.set(period.format, period.from)
    }
    for (const period of periods) {
      period.open = newest.get(period.format) === period.from
    }

    return periods
  }
}

function previousDay(iso: string): string {
  return DateTime.fromISO(iso).minus({ days: 1 }).toISODate() ?? iso
}
