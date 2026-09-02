import SignIn from '#models/sign_in'
import transactionService from '#services/transaction_service'
import { SIGN_IN_KINDS, type SignInKind } from '#constants/sign_ins'

export type SignInDay = {
  /** `YYYY-MM-DD`; a sign-in happens on a day, not at an instant anybody reads. */
  day: string
} & Record<SignInKind, number>

export type SignInSummary = {
  days: SignInDay[]
  totals: Record<SignInKind, number>
  /** How many different accounts got in at all, guests aside. */
  people: number
}

/** Long enough to see a trend, short enough to stay one screen. */
const WINDOW_DAYS = 30

export default class SignInManager {
  /**
   * How many people got in, per day, by how they got in.
   *
   * Counts and nothing else, because the table holds nothing else. The figure
   * this exists for is the `guest` column: whether the door for people who will
   * not register is used, which is the only way to find out whether keeping it
   * is worth anything.
   */
  async summary(): Promise<SignInSummary> {
    const trx = transactionService.getTransaction()

    const rows = await trx.rawQuery(
      `select to_char(created_at::date, 'YYYY-MM-DD') as day, kind, count(*)::int as total
       from sign_ins
       where created_at >= current_date - :window::int
       group by 1, 2
       order by 1 asc`,
      { window: WINDOW_DAYS }
    )

    const empty = () =>
      Object.fromEntries(SIGN_IN_KINDS.map((kind) => [kind, 0])) as Record<SignInKind, number>

    const byDay = new Map<string, SignInDay>()
    const totals = empty()

    for (const row of rows.rows as { day: string; kind: SignInKind; total: number }[]) {
      const day = byDay.get(row.day) ?? { day: row.day, ...empty() }
      day[row.kind] = row.total
      byDay.set(row.day, day)
      totals[row.kind] += row.total
    }

    /*
     * Guests are excluded from the head count and not from the chart: they all
     * share one account, so counting distinct users there would answer "is the
     * guest account one account", which it is.
     */
    const distinct = await SignIn.query({ client: trx })
      .whereNot('kind', 'guest')
      .whereRaw(`created_at >= current_date - ?::int`, [WINDOW_DAYS])
      .countDistinct('user_id as total')

    return {
      days: [...byDay.values()],
      totals,
      people: Number((distinct[0] as unknown as { $extras: { total: string } }).$extras.total ?? 0),
    }
  }
}
