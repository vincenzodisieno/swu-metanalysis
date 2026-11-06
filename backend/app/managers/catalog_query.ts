import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import type Card from '#models/card'
import type { Filter } from '#managers/filters'
import type { ModifierMap } from '#managers/modifiers'
import type { ListFilter } from '#constants/list_query'
import { CARD_SEARCH_MAX, COLLECTION_VIEWS, type CollectionView } from '#constants/catalog'
import { isTokenSql, printingFamilySql } from '#constants/star_wars'
import { PLAYSET_COPIES } from '#constants/catalog'
import transactionService from '#services/transaction_service'

type CardQuery = ModelQueryBuilderContract<typeof Card, Card>

/**
 * Lower case, no accents, straight quotes: what a reader types against what a
 * card prints. An Italian rules text says "unità" and nobody types the accent;
 * the publisher prints "Sabine’s" and every keyboard sends "Sabine's".
 *
 * Spelled as `translate` rather than `unaccent` because it needs no extension,
 * and the letters are the ones the five languages the catalog holds print.
 */
const FROM = 'àáâãäåèéêëìíîïòóôõöùúûüçñßœæ’‘'
const TO = "aaaaaaeeeeiiiiooooouuuucnsoa''"

const folded = (sql: string) => `translate(lower(${sql}), '${FROM}', '${TO}')`

export function foldText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’‘]/g, "'")
    .replace(/ß/g, 's')
}

/**
 * Everything a card says, as one string to search: the name and subtitle, the
 * three boxes of text, and the traits and keywords - "Mandalorian" is a word
 * people search for, and it is printed in no rules box.
 */
const document = (alias: string) =>
  folded(
    [
      `${alias}.name`,
      `${alias}.subtitle`,
      `${alias}.text`,
      `${alias}.deploy_box`,
      `${alias}.epic_action`,
      `${alias}.traits::text`,
      `${alias}.keywords::text`,
    ]
      .map((column) => `coalesce(${column}, '')`)
      .join(` || ' ' || `)
  )

/** `%` and `_` are a pattern's own; a search for "100%" means the characters. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`)

/**
 * "SOR 42", "sor042", "P25-12": a collector reading the corner of a card.
 *
 * A code with digits in it - P25, J24 - needs the space or the dash: run
 * together, "p2512" is P25 12 or P2 512, and only letters can be told from the
 * number without one.
 */
const COLLECTOR_NUMBER = /^(?:([a-z]{2,5})\s*|([a-z][a-z0-9]{1,5})[\s-]+)0*(\d{1,3})$/i

/**
 * The catalog's search box: every word has to appear somewhere on the card.
 *
 * In English or in any language the card is translated into, word by word - so
 * "Annientamento" finds Vanquish, and a reader can mix the two when the Italian
 * name is the one they remember and the English rules are the ones they read.
 * Every word must match rather than any: a search is typed to narrow, and the
 * third word of "sentinel shielded unit" is there to cut the list, not to add
 * every unit to it.
 *
 * No index behind it, on purpose: the catalog is three thousand cards and ten
 * thousand translations, and a scan of that is a few milliseconds - an index
 * would cost every import more than it saves a reader.
 */
export const textSearch: Filter<typeof Card> = (query, filters) => {
  const raw = typeof filters.search === 'string' ? filters.search.slice(0, CARD_SEARCH_MAX) : ''
  const words = foldText(raw).split(/\s+/).filter(Boolean).slice(0, 8)
  if (words.length === 0) return query

  const corner = COLLECTOR_NUMBER.exec(raw.trim())

  return query.where((outer) => {
    if (corner) {
      const [, letters, code, number] = corner
      const set = letters ?? code
      outer.orWhereRaw(
        `((upper(cards.printing_set) = ? or upper(cards.set) = ?) and ltrim(cards.number, '0') = ?)`,
        [set.toUpperCase(), set.toUpperCase(), number]
      )
    }

    outer.orWhere((every) => {
      // "SOR 10" is a printing when SOR is a set, and only then a pair of words:
      // read both ways it also found every card whose text says "sorella" and "10".
      if (corner) {
        const code = (corner[1] ?? corner[2]).toUpperCase()
        every.whereRaw(`not exists (select 1 from card_variants cv where upper(cv.set) = ?)`, [
          code,
        ])
      }
      /*
       * One pass over the cards, not one per catalog row and word: each card's
       * text in every language is folded once into a single string, and every
       * word is a LIKE against it. Uncorrelated, so Postgres runs it once and
       * hashes the ids - written per row it took a second and a half for three
       * words.
       */
      every.whereRaw(
        `cards.id in (
          select d.id from (
            select s.id, ${document('s')} || ' ' || coalesce((
              select string_agg(${document('t')}, ' ') from card_translations t where t.card_id = s.id
            ), '') as body
            from cards s
          ) d
          where ${words.map(() => `d.body like ? escape '\\'`).join(' and ')}
        )`,
        words.map((word) => `%${escapeLike(word)}%`)
      )
    })
  })
}

const list = (filter: ListFilter) =>
  (Array.isArray(filter.value) ? filter.value : [filter.value]).map(String).filter(Boolean)

type AnyQuery = Parameters<NonNullable<ModifierMap[string]['where']>>[0]

/** A JSON array column holding every value asked for. */
const containsAll = (column: string) => (query: AnyQuery, filter: ListFilter) => {
  const values = list(filter)
  if (values.length > 0) query.whereRaw(`${column} @> ?::jsonb`, [JSON.stringify(values)])
}

/**
 * What the catalog can be narrowed and ordered by.
 *
 * Containment for the arrays, and "all of them" rather than "any": picking
 * Mandalorian and then Rebel is narrowing to cards that are both, which is how
 * every filter in the panel reads. Arenas are the exception - a card is in one,
 * and asking for Ground and Space means either.
 */
export const CATALOG_MODIFIERS: ModifierMap = {
  name: { column: 'name', operators: ['contains'], sortable: true },
  set: { column: 'set', operators: ['eq', 'in'], sortable: true },
  type: { column: 'type', operators: ['eq', 'in'], sortable: true },
  rarity: { column: 'rarity', operators: ['eq', 'in'], sortable: true },
  cost: { column: 'cost', operators: ['eq', 'gte', 'lte', 'between'], sortable: true },
  power: { column: 'power', operators: ['eq', 'gte', 'lte', 'between'], sortable: true },
  hp: { column: 'hp', operators: ['eq', 'gte', 'lte', 'between'], sortable: true },
  upgradePower: { column: 'upgrade_power', operators: ['eq', 'gte', 'lte', 'between'] },
  upgradeHp: { column: 'upgrade_hp', operators: ['eq', 'gte', 'lte', 'between'] },
  unique: { column: 'is_unique', operators: ['eq'] },
  artist: { column: 'artist', operators: ['eq', 'in'] },
  version: { column: 'variant_type', expression: printingFamilySql('cards'), operators: ['in'] },
  traits: { column: 'traits', operators: ['in'], where: containsAll('cards.traits') },
  keywords: { column: 'keywords', operators: ['in'], where: containsAll('cards.keywords') },
  aspects: { column: 'aspects', operators: ['in'], where: containsAll('cards.aspects') },
  /*
   * Exactly these and nothing else: containment both ways. A Vigilance
   * Heroism unit is not a Vigilance card to somebody building mono-blue, and
   * "has these" cannot say so.
   */
  aspectsExact: {
    column: 'aspects',
    operators: ['in'],
    where: (query, filter) => {
      const values = JSON.stringify(list(filter))
      query.whereRaw(`(cards.aspects @> ?::jsonb and ?::jsonb @> cards.aspects)`, [values, values])
    },
  },
  noAspect: {
    column: 'aspects',
    operators: ['eq'],
    where: (query, filter) => {
      if (filter.value === true || filter.value === 'true') {
        query.whereRaw(`jsonb_array_length(coalesce(cards.aspects, '[]'::jsonb)) = 0`)
      }
    },
  },
  arenas: {
    column: 'arenas',
    operators: ['in'],
    where: (query, filter) => {
      const values = list(filter)
      if (values.length > 0) query.whereRaw(`jsonb_exists_any(cards.arenas, ?::text[])`, [values])
    },
  },
}

/** The printings of one catalog tile: same card, same version. */
const sameVersion = `v.card_id = cards.id and ${printingFamilySql('v')} = ${printingFamilySql('cards')}`

/**
 * One person's view of the catalog: what they have, lack, lent or hold.
 *
 * The owner is the session's and never the request's - see CardManager.forOwner
 * - so an anonymous reader asking for `owned` gets the catalog unfiltered
 * rather than somebody else's collection.
 */
export function collectionView(query: CardQuery, view: unknown, owner: number | null): CardQuery {
  if (owner === null || !COLLECTION_VIEWS.includes(view as CollectionView)) return query

  const held = `select 1 from collection_items ci
    join card_variants v on v.id = ci.card_variant_id
    where ci.user_id = ? and ${sameVersion}`
  const onLoan = (side: 'lender_id' | 'borrower_id') => `select 1 from loans l
    join collection_items ci on ci.id = l.collection_item_id
    join card_variants v on v.id = ci.card_variant_id
    where l.${side} = ? and l.returned_at is null and ${sameVersion}`

  switch (view as CollectionView) {
    case 'owned':
      return query.whereRaw(`exists (${held})`, [owner])
    case 'missing':
      return query.whereRaw(`not exists (${held})`, [owner])
    case 'playset':
      return query.whereRaw(
        `${printingFamilySql('cards')} = 'Standard' and not ${isTokenSql('cards')}
         and (select coalesce(sum(ci.quantity), 0) from collection_items ci
              join card_variants v on v.id = ci.card_variant_id
              join cards c on c.id = v.card_id
              where ci.user_id = ? and c.key = cards.key)
           < (case when cards.type in ('Leader', 'Base') then 1 else ${PLAYSET_COPIES} end)`,
        [owner]
      )
    case 'lent':
      return query.whereRaw(`exists (${onLoan('lender_id')})`, [owner])
    case 'borrowed':
      return query.whereRaw(`exists (${onLoan('borrower_id')})`, [owner])
  }
}

export type FacetValue = { value: string; label: string; count: number }

/**
 * The values a facet holds, with how many cards carry each, labelled in the
 * reader's language.
 *
 * The label is read off the translations rather than kept in a table: a card
 * and its translation list their traits in the same order, so pairing them by
 * position and keeping the commonest pairing gives "Veicolo" for "Vehicle" on
 * 567 cards out of 570 - and the three that disagree are outvoted rather than
 * having to be found.
 */
export async function facetValues(
  column: 'traits' | 'keywords' | 'artist',
  locale: string | null
): Promise<FacetValue[]> {
  const trx = transactionService.getTransaction()

  if (column === 'artist') {
    const rows = await trx.rawQuery<{ rows: { value: string; count: number }[] }>(
      `select artist as value, count(*)::int as count from cards
       where artist is not null and artist <> '' group by artist order by artist`
    )
    return rows.rows.map((row) => ({ ...row, label: row.value }))
  }

  const counts = await trx.rawQuery<{ rows: { value: string; count: number }[] }>(
    `select value, count(*)::int as count
     from cards cross join lateral jsonb_array_elements_text(coalesce(${column}, '[]'::jsonb)) value
     group by value order by value`
  )

  const labels = new Map<string, string>()
  if (locale) {
    const pairs = await trx.rawQuery<{ rows: { value: string; label: string }[] }>(
      `select distinct on (value) value, label from (
         select b.value, t.value as label, count(*) as n
         from cards c
         join card_translations ct on ct.card_id = c.id and ct.locale = ?
         cross join lateral jsonb_array_elements_text(c.${column}) with ordinality b(value, i)
         join lateral jsonb_array_elements_text(ct.${column}) with ordinality t(value, j) on j = b.i
         where jsonb_array_length(c.${column}) = jsonb_array_length(ct.${column})
         group by 1, 2
       ) pairs
       order by value, n desc`,
      [locale]
    )
    for (const row of pairs.rows) labels.set(row.value, row.label)
  }

  return counts.rows.map((row) => ({ ...row, label: labels.get(row.value) ?? row.value }))
}
