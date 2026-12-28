import transactionService from '#services/transaction_service'
import { NO_PRICES, type PriceSource, type Prices } from '#constants/prices'
import { priceVariantSql } from '#constants/star_wars'

/**
 * What a card costs on each market, by its key: the cheapest plain copy among the sets that
 * print it, because nobody completes a deck by buying the hyperspace.
 */
export async function pricesOfCards(keys: string[]): Promise<Map<string, Prices>> {
  const result = await transactionService.getTransaction().rawQuery(
    `select c.key as wanted, p.source, min(coalesce(p.market, p.low, p.mid))::float8 as price
     from cards c
     join card_prices p on p.card_id = c.id and p.variant = 'Standard'
     where c.key = any(:keys)
     group by c.key, p.source`,
    { keys }
  )
  return byWanted(result.rows as Row<string>[])
}

/** What one printing costs, filed the way the collection's value reads it. */
export async function pricesOfPrintings(ids: number[]): Promise<Map<number, Prices>> {
  const result = await transactionService.getTransaction().rawQuery(
    `select v.id as wanted, p.source, min(coalesce(p.market, p.low, p.mid))::float8 as price
     from card_variants v
     join cards c on c.id = v.card_id
     join card_prices p on p.card_id = v.card_id and p.variant = ${priceVariantSql('c', 'v', 'p')}
     where v.id = any(:ids)
     group by v.id, p.source`,
    { ids }
  )
  return byWanted(result.rows as Row<number>[])
}

type Row<Wanted> = { wanted: Wanted; source: PriceSource; price: number | null }

function byWanted<Wanted>(rows: Row<Wanted>[]): Map<Wanted, Prices> {
  const found = new Map<Wanted, Prices>()
  for (const { wanted, source, price } of rows) {
    found.set(wanted, { ...(found.get(wanted) ?? NO_PRICES), [source]: price })
  }
  return found
}
