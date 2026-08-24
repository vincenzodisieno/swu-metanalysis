import { DateTime } from 'luxon'
import FormatChange from '#models/format_change'
import Card from '#models/card'
import BaseManager from '#managers/base_manager'
import { search } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import type { ListSort } from '#constants/list_query'
import transactionService from '#services/transaction_service'
import type { FormatPeriod } from '#constants/format_changes'
import { createFormatChangeValidator, updateFormatChangeValidator } from '#validators/format_change'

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

  async create(payload: Record<string, unknown>) {
    const row = await super.create(payload)
    row.cardId = await this.resolve(row.cardName)
    await row.useTransaction(transactionService.getTransaction()).save()
    return row
  }

  async update(id: number | string, payload: Record<string, unknown>) {
    const row = await super.update(id, payload)
    row.cardId = await this.resolve(row.cardName)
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
      const cuts = changes
        .filter((change) => change.format === format)
        .map((change) => change.effectiveOn.toISODate())
        .filter((date): date is string => !!date && date > first && date <= last)

      const unique = [...new Set(cuts)].sort()
      if (unique.length === 0) {
        periods.push({ id: `${format}|${set}`, label: set, format, set, from: first, to: last })
        continue
      }

      const bounds = [first, ...unique, null]
      for (let index = 0; index < bounds.length - 1; index += 1) {
        const from = bounds[index]!
        const nextCut = bounds[index + 1]
        const to = nextCut ? previousDay(nextCut) : last
        periods.push({
          id: `${format}|${set}|${from}`,
          // The date the segment starts, because that is the thing the reader
          // recognises from the announcement they read.
          label: index === 0 ? `${set} · ≤ ${to}` : `${set} · ${from} →`,
          format,
          set,
          from,
          to,
        })
      }
    }

    return periods
  }
}

function previousDay(iso: string): string {
  return DateTime.fromISO(iso).minus({ days: 1 }).toISODate() ?? iso
}
