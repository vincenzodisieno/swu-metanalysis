import { Exception } from '@adonisjs/core/exceptions'
import Card from '#models/card'
import CardVariant from '#models/card_variant'
import type User from '#models/user'
import WishlistGoal from '#models/wishlist_goal'
import CurrencyManager from '#managers/currency_manager'
import { serializeCard, type EntryCardEntry } from '#managers/entry_manager'
import localeService from '#services/locale_service'
import transactionService from '#services/transaction_service'
import { DISPLAY_CURRENCY, RATE_BASE } from '#constants/prices'
import {
  catalogGroupSql,
  priceVariantSql,
  printingFamilySql,
  printingRankSql,
} from '#constants/star_wars'
import type { WishCounting } from '#constants/wishlist'
import { goalMissingValidator, wishGoalValidator } from '#validators/wishlist'

type Money = { amount: number; currency: string }

export type GoalPrinting = {
  id: number
  variantType: string
  set: string
  number: string
  frontArt: string
  backArt: string | null
}

export type GoalSummary = {
  id: number
  /** Null is every expansion. */
  set: string | null
  setName: string | null
  copies: number
  counting: WishCounting
  /** The cards - or versions, or printings - the goal covers. */
  units: number
  complete: number
  /** Copies still to get, across the goal. */
  missing: number
  missingCost: Money | null
  /** Units still missing that no shop prices, so the cost is a floor. */
  unpriced: number
}

export type GoalUnit = {
  card: EntryCardEntry['card']
  /** The printing that stands for a version, or the one a printing goal names. */
  printing: GoalPrinting | null
  /** The version or printing name, for the goals that count them apart. */
  version: string | null
  target: number
  owned: number
  missing: number
  unitPrice: Money | null
  /**
   * Copies the person reading a shared wishlist could hand over - theirs that
   * count the way the goal counts, minus what they have lent out - or null.
   */
  yours: number | null
}

export type GoalPage = {
  data: GoalUnit[]
  meta: { total: number; page: number; perPage: number; lastPage: number }
}

const FAMILY = printingFamilySql('v')

/**
 * How a goal tells one wanted thing from another, and which owned copies are
 * that thing: the same expression groups the collection and names the unit,
 * so the two cannot disagree about what a copy counts towards.
 */
const UNIT_KEY: Record<WishCounting, string> = {
  card: 'c.key',
  set: 'c.id::text',
  version: `c.id::text || ':' || ${FAMILY}`,
  printing: 'v.id::text',
}

/** What one missing copy costs: the cheapest way to meet it, as the goal counts. */
const UNIT_PRICE: Record<WishCounting, string> = {
  card: `(select min(coalesce(p.market, p.low, p.mid)) from card_prices p
          join cards pc on pc.id = p.card_id
          where pc.key = u.key and p.variant = 'Standard')`,
  set: `(select min(coalesce(p.market, p.low, p.mid)) from card_prices p
         where p.card_id = u.card_id and p.variant = 'Standard')`,
  version: `(select min(coalesce(p.market, p.low, p.mid)) from card_variants v
             join cards c on c.id = v.card_id
             join card_prices p on p.card_id = v.card_id and p.variant = ${priceVariantSql('c', 'v')}
             where v.card_id = u.card_id and ${FAMILY} = u.version)`,
  printing: `(select min(coalesce(p.market, p.low, p.mid)) from card_variants v
              join cards c on c.id = v.card_id
              join card_prices p on p.card_id = v.card_id and p.variant = ${priceVariantSql('c', 'v')}
              where v.id = u.variant_id)`,
}

/**
 * The goals a reader sets on their wishlist, each answered against the
 * collection at the moment it is read.
 *
 * Nothing is copied into a list: "three of every card in the set" is kept as
 * that sentence, so a card the reader already has three of is simply not
 * missing, and one they pick up drops off the next time they look. A leader or
 * a base is wanted once at most, which is what a deck runs and what a
 * collector keeps.
 */
export default class WishlistGoalManager {
  async goals(user: User): Promise<GoalSummary[]> {
    const goals = await WishlistGoal.query({ client: transactionService.getTransaction() })
      .where('userId', user.id)
      .orderBy('createdAt', 'asc')
    return this.summaries(user, goals)
  }

  async summaries(user: User, goals: WishlistGoal[]): Promise<GoalSummary[]> {
    if (goals.length === 0) return []
    const trx = transactionService.getTransaction()
    const rate = await this.rate()
    const names = await this.setNames(goals)

    const out: GoalSummary[] = []
    for (const goal of goals) {
      const { sql, bindings } = await this.unitsSql(goal, user.id, null)
      const result = await trx.rawQuery(
        `with units as (${sql})
         select count(*)::int as units,
                count(*) filter (where missing = 0)::int as complete,
                coalesce(sum(missing), 0)::int as missing,
                coalesce(sum(missing * price) filter (where missing > 0), 0)::float8 as cost,
                count(*) filter (where missing > 0 and price is null)::int as unpriced
         from units`,
        bindings
      )
      const row = result.rows[0] as Record<string, number>
      out.push({
        id: goal.id,
        set: goal.set,
        setName: goal.set ? (names.get(goal.set) ?? null) : null,
        copies: goal.copies,
        counting: goal.counting,
        units: Number(row.units),
        complete: Number(row.complete),
        missing: Number(row.missing),
        missingCost: Number(row.cost) > 0 ? this.money(Number(row.cost), rate) : null,
        unpriced: Number(row.unpriced),
      })
    }
    return out
  }

  /** Sets a goal; the same set and way of counting again only changes the copies. */
  async create(user: User, payload: unknown): Promise<GoalSummary> {
    const data = await wishGoalValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const set = data.set ?? null

    if (set !== null) {
      const found = await trx.rawQuery(
        `select 1 from cards c where c.set = ? or ${catalogGroupSql('c')} = ? limit 1`,
        [set, set]
      )
      if (found.rows.length === 0) throw new Exception('No such set', { status: 422 })
    }

    const query = WishlistGoal.query({ client: trx })
      .where('userId', user.id)
      .where('counting', data.counting)
    const existing = await (set === null ? query.whereNull('set') : query.where('set', set)).first()

    const goal = existing
      ? await existing.merge({ copies: data.copies }).useTransaction(trx).save()
      : await WishlistGoal.create(
          { userId: user.id, set, copies: data.copies, counting: data.counting },
          { client: trx }
        )
    const [summary] = await this.summaries(user, [goal])
    return summary
  }

  async remove(user: User, id: number | string): Promise<void> {
    const goal = await this.mine(user, id)
    await goal.useTransaction(transactionService.getTransaction()).delete()
  }

  /** What one of the reader's goals is still missing, a page at a time. */
  async missing(user: User, id: number | string, payload: unknown): Promise<GoalPage> {
    const goal = await this.mine(user, id)
    return this.page(goal, user.id, null, payload)
  }

  /**
   * The same for a goal on a shared wishlist, with what the reader could give.
   * The goal is found through the owner, so a link opens only its own goals.
   */
  async sharedMissing(
    owner: User,
    goalId: number | string,
    reader: User | null,
    payload: unknown
  ): Promise<GoalPage> {
    const goal = await this.mine(owner, goalId)
    const giving = reader !== null && reader.id !== owner.id
    return this.page(goal, owner.id, giving ? reader!.id : null, payload)
  }

  private async page(
    goal: WishlistGoal,
    owner: number,
    reader: number | null,
    payload: unknown
  ): Promise<GoalPage> {
    const data = await goalMissingValidator.validate(payload)
    const page = data.page ?? 1
    const perPage = data.perPage ?? 60
    const search = data.search
    const trx = transactionService.getTransaction()
    const { sql, bindings } = await this.unitsSql(goal, owner, reader)
    const words = (search ?? '').trim()
    const filter = words ? `and (u.name ilike :search or u.subtitle ilike :search)` : ''
    const params = {
      ...bindings,
      search: `%${words}%`,
      limit: perPage,
      offset: (page - 1) * perPage,
    }

    const counted = await trx.rawQuery(
      `with units as (${sql}) select count(*)::int as total from units u
       where u.missing > 0 ${filter}`,
      params
    )
    const total = Number((counted.rows[0] as { total: number }).total)
    const rows = await trx.rawQuery(
      `with units as (${sql})
       select * from units u
       where u.missing > 0 ${filter}
       order by u.set_sort desc nulls last, u.set, u.sort_number, u.rank, u.version
       limit :limit offset :offset`,
      params
    )
    const units = rows.rows as Record<string, unknown>[]

    const cardIds = [...new Set(units.map((row) => Number(row.card_id)))]
    const variantIds = units.flatMap((row) =>
      row.variant_id === null ? [] : [Number(row.variant_id)]
    )
    const cards = cardIds.length
      ? await Card.query({ client: trx })
          .whereIn('id', cardIds)
          .if(!localeService.isBase(), (query) =>
            query.preload('translations', (translations) =>
              translations.where('locale', localeService.get())
            )
          )
      : []
    const variants = variantIds.length
      ? await CardVariant.query({ client: trx }).whereIn('id', variantIds)
      : []
    const cardById = new Map(cards.map((card) => [card.id, card]))
    const variantById = new Map(variants.map((variant) => [variant.id, variant]))
    const rate = units.some((row) => row.price !== null) ? await this.rate() : null

    return {
      data: units.map((row) => {
        const variant = row.variant_id === null ? null : variantById.get(Number(row.variant_id))
        return {
          card: serializeCard(cardById.get(Number(row.card_id)) ?? null),
          printing: variant
            ? {
                id: variant.id,
                variantType: variant.variantType,
                set: variant.set,
                number: variant.number,
                frontArt: variant.frontArt,
                backArt: variant.backArt,
              }
            : null,
          version: row.version === null ? null : String(row.version),
          target: Number(row.target),
          owned: Number(row.owned),
          missing: Number(row.missing),
          unitPrice: row.price === null ? null : this.money(Number(row.price), rate),
          yours: reader === null ? null : Number(row.spare ?? 0),
        }
      }),
      meta: { total, page, perPage, lastPage: Math.max(1, Math.ceil(total / perPage)) },
    }
  }

  /**
   * One row per thing the goal wants, with how many the owner holds of it.
   *
   * The scope is the cards of the set - an expansion's own, so its weekly-play
   * promos are not cards of it, or every card of a promo tab - or of every
   * expansion. Which owned copies meet a row is UNIT_KEY's, for owner and
   * reader alike.
   */
  private async unitsSql(
    goal: WishlistGoal,
    owner: number,
    reader: number | null
  ): Promise<{ sql: string; bindings: Record<string, string | number> }> {
    const scope = await this.scopeSql(goal.set)
    const key = UNIT_KEY[goal.counting]
    const target = `case when c.type in ('Leader', 'Base') then least(cast(:copies as int), 1)
                    else cast(:copies as int) end`
    const shown = `c.key, c.name, c.subtitle, ${target} as target,
                   c.set_sort, c.set, lpad(c.number, 6, '0') as sort_number`

    const units: Record<WishCounting, string> = {
      // The newest expansion's row stands for the card, where several print it.
      card: `select distinct on (c.key) ${key} as k, c.id as card_id, null::int as variant_id,
                    null::text as version, 0 as rank, ${shown}
             from cards c where ${scope.sql}
             order by c.key, c.main_set desc, c.set_sort desc nulls last, lpad(c.number, 6, '0')`,
      set: `select ${key} as k, c.id as card_id, null::int as variant_id, null::text as version,
                   0 as rank, ${shown}
            from cards c where ${scope.sql}`,
      // A version is drawn with its first printing; every printing of it counts.
      version: `select distinct on (c.id, ${FAMILY}) ${key} as k, c.id as card_id,
                       v.id as variant_id, ${FAMILY} as version, v.id as rank, ${shown}
                from cards c join card_variants v on v.card_id = c.id where ${scope.sql}
                order by c.id, ${FAMILY}, ${printingRankSql('v')}`,
      printing: `select ${key} as k, c.id as card_id, v.id as variant_id,
                        v.variant_type as version, v.id as rank, ${shown}
                 from cards c join card_variants v on v.card_id = c.id where ${scope.sql}`,
    }

    const holdings = (param: string) => `(
      select ${key} as k, sum(ci.quantity)::int as n
      from collection_items ci
      join card_variants v on v.id = ci.card_variant_id
      join cards c on c.id = v.card_id
      where ci.user_id = :${param}
      group by 1
    )`
    const lent = `(
      select ${key} as k, sum(l.quantity)::int as n
      from loans l
      join collection_items ci on ci.id = l.collection_item_id
      join card_variants v on v.id = ci.card_variant_id
      join cards c on c.id = v.card_id
      where l.lender_id = :reader and l.returned_at is null
      group by 1
    )`

    const sql = `
      select u.*,
             coalesce(m.n, 0) as owned,
             greatest(u.target - coalesce(m.n, 0), 0) as missing,
             ${UNIT_PRICE[goal.counting]} as price
             ${reader === null ? '' : ', greatest(coalesce(t.n, 0) - coalesce(l.n, 0), 0) as spare'}
      from (${units[goal.counting]}) u
      left join ${holdings('owner')} m on m.k = u.k
      ${reader === null ? '' : `left join ${holdings('reader')} t on t.k = u.k left join ${lent} l on l.k = u.k`}`

    return {
      sql,
      bindings: {
        ...scope.bindings,
        copies: goal.copies,
        owner,
        ...(reader === null ? {} : { reader }),
      },
    }
  }

  /**
   * The cards a goal is about. An expansion is its own cards; a promo tab is
   * the catalog's tab, which is what the reader picked it from; nothing is
   * every expansion. Tokens are nobody's playset.
   */
  private async scopeSql(set: string | null): Promise<{ sql: string; bindings: { set?: string } }> {
    const notToken = `c.type not ilike '%token%'`
    if (set === null) return { sql: `c.main_set and ${notToken}`, bindings: {} }

    const main = await transactionService
      .getTransaction()
      .from('cards')
      .where('set', set)
      .where('main_set', true)
      .first()
    return main
      ? { sql: `c.set = :set and ${notToken}`, bindings: { set } }
      : { sql: `${catalogGroupSql('c')} = :set and ${notToken}`, bindings: { set } }
  }

  private async setNames(goals: WishlistGoal[]): Promise<Map<string, string>> {
    const sets = [...new Set(goals.flatMap((goal) => (goal.set ? [goal.set] : [])))]
    if (sets.length === 0) return new Map()
    const result = await transactionService
      .getTransaction()
      .rawQuery<{ rows: { code: string; name: string | null }[] }>(
        `select ${catalogGroupSql('cards')} as code,
                max(set_name) filter (where main_set or parent_set is null) as name
         from cards group by 1 having ${catalogGroupSql('cards')} = any(?)`,
        [sets]
      )
    return new Map(result.rows.flatMap((row) => (row.name ? [[row.code, row.name]] : [])))
  }

  private async rate() {
    return new CurrencyManager().rate()
  }

  private money(amount: number, rate: number | null): Money {
    return rate === null
      ? { amount: Number(amount.toFixed(2)), currency: RATE_BASE }
      : { amount: Number((amount * rate).toFixed(2)), currency: DISPLAY_CURRENCY }
  }

  /** Somebody else's goal is a 404, not a 403: it is not theirs to know it exists. */
  private async mine(user: User, id: number | string): Promise<WishlistGoal> {
    const goal = await WishlistGoal.query({ client: transactionService.getTransaction() })
      .where('id', Number(id))
      .where('userId', user.id)
      .first()
    if (!goal) throw new Exception('No such goal', { status: 404 })
    return goal
  }
}
