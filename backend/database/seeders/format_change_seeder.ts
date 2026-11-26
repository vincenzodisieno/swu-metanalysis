import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
import Card from '#models/card'
import FormatChange from '#models/format_change'
import type { FormatChangeKind } from '#constants/format_changes'

const ARTICLE = 'https://starwarsunlimited.com/articles'

/**
 * Every suspension the publisher has announced, with the date it took effect.
 *
 * Read out of the announcements themselves rather than remembered, and the date
 * is the one the article states, not the day it was published: the two are a
 * week or two apart every time, and the events in between were played under the
 * old pool. `A Leader Suspended` went up on 6 November 2024 and took effect on
 * the 8th; the April 2025 update went up on the 9th and took effect on the 11th.
 *
 * One row breaks that rule: `Cad Banned` names no effective date at all, so its
 * date is the day play actually moved rather than a sentence anyone can quote.
 *
 * Correcting a date is not an edit. The seeder keys on
 * (format, effectiveOn, cardName), so a new date writes a second row and leaves
 * the old one still cutting the periods where it always did - which reads as a
 * period that will not go away. Whenever one of these dates moves, list the old
 * one in `SUPERSEDED` below.
 *
 * Also absent: `Updates and Rotations`, which explains how rotation will work
 * rather than rotating anything on a date.
 *
 * Idempotent on (format, effectiveOn, cardName), so a redeploy neither
 * duplicates a row nor overwrites a correction made in the app.
 */
type Seeded = {
  format: string
  effectiveOn: string
  kind: FormatChangeKind
  /**
   * As the announcement writes it, which is usually without the subtitle. For a
   * `release`, the set's name.
   */
  cardName: string
  /**
   * The printing, as set and collector number.
   *
   * The name alone does not identify a card: four leaders are called Boba Fett
   * and the announcement says only "Boba Fett", so resolving by name refuses -
   * correctly, because guessing would attach the row to a card nobody named.
   * The article always states the set and the number, and those do identify one
   * printing, so they are what the link is made from.
   */
  set?: string
  number?: string
  /** Null where no single article announced it, which is how a set launches. */
  slug: string | null
  note: string
}

const CHANGES: Seeded[] = [
  {
    format: 'Premier',
    effectiveOn: '2024-11-08',
    kind: 'suspension',
    cardName: 'Boba Fett',
    set: 'SOR',
    number: '15',
    slug: 'a-leader-suspended',
    note: 'Collecting the Bounty (Spark of Rebellion) - the leader, not the unit.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-04-11',
    kind: 'suspension',
    cardName: 'Triple Dark Raid',
    set: 'SHD',
    number: '194',
    slug: 'suspension-update-april-2025',
    note: 'Shadows of the Galaxy, 194.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-04-11',
    kind: 'suspension',
    cardName: 'Jango Fett',
    set: 'TWI',
    number: '16',
    slug: 'suspension-update-april-2025',
    note: 'Twilight of the Republic, 16.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-04-11',
    kind: 'suspension',
    cardName: 'DJ',
    set: 'SHD',
    number: '213',
    slug: 'suspension-update-april-2025',
    note: 'Shadows of the Galaxy, 213.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-09-22',
    kind: 'suspension',
    cardName: 'Force Throw',
    set: 'SOR',
    number: '167',
    slug: 'throwing-the-meta-for-a-loop',
    note: 'Spark of Rebellion, 167.',
  },
  {
    format: 'Eternal',
    effectiveOn: '2026-04-24',
    kind: 'suspension',
    cardName: 'War Juggernaut',
    set: 'JTL',
    number: '170',
    slug: 'eternal-format-update-april-2026',
    note: 'Jump to Lightspeed, 170. The first suspensions in Eternal.',
  },
  {
    format: 'Eternal',
    effectiveOn: '2026-04-24',
    kind: 'suspension',
    cardName: 'IG-2000',
    set: 'JTL',
    number: '140',
    slug: 'eternal-format-update-april-2026',
    note: 'Jump to Lightspeed, 140.',
  },
  {
    format: 'Premier',
    /*
     * The Monday after the announcement, and the only date in this file that
     * was not read off an article. `Cad Banned` went up on Monday 24 August
     * 2026 and names no effective date anywhere; play moved the following
     * Monday. Nothing here can check that, so it is the row to correct first if
     * the periods ever look a week out.
     */
    effectiveOn: '2026-08-31',
    kind: 'suspension',
    cardName: 'Cad Bane',
    set: 'ASH',
    number: '11',
    slug: 'cad-banned',
    note: 'Ashes of the Empire, 11 - the leader "Still Faster than You", not any of the units. The announcement states no effective date; this is the Monday after it, the pattern every earlier suspension followed.',
  },
  ...[
    {
      cardName: 'Chimaera',
      set: 'ASH',
      number: '52',
      note: 'Ashes of the Empire, 52 - "A Frightening Reality".',
    },
    {
      cardName: 'Koska Reeves',
      set: 'ASH',
      number: '79',
      note: 'Ashes of the Empire, 79 - "Warrior of Mandalore".',
    },
    {
      cardName: 'Neel',
      set: 'ASH',
      number: '248',
      note: 'Ashes of the Empire, 248 - "The Cutest Boy".',
    },
    {
      cardName: 'Aggressive Negotiations',
      set: 'SEC',
      number: '179',
      note: 'Secrets of Power, 179.',
    },
  ].map((card) => ({
    ...card,
    format: 'Premier',
    /*
     * The day after the article, which says "effective immediately" and went up
     * on Sunday 9 November 2026 at 16:00 UTC: that Sunday's events had been
     * played, or had started, with the old pool, and a period opening on the
     * 9th would count them as the first events without these four cards.
     */
    effectiveOn: '2026-11-10',
    kind: 'suspension' as const,
    slug: 'premier-format-update-november-2026',
  })),
  {
    format: 'Eternal',
    /*
     * The day after the article, by the same reading as the Premier one above:
     * "effective immediately", published on Monday 23 November 2026 at 21:30
     * UTC, when that Monday's events had been played with the old pool.
     */
    effectiveOn: '2026-11-24',
    kind: 'suspension',
    cardName: 'Data Vault',
    set: 'JTL',
    number: '24',
    slug: 'eternal-format-update-november-2026',
    note: 'Jump to Lightspeed, 24. Suspended for three set releases rather than two, as every suspension from this one on.',
  },
  /*
   * Icons 2027 Edition reached the shops on 20 November 2026 but tournaments
   * only on the 27th: the events of the weekend in between were played without
   * it. The day the pool grew is the one that cuts the set, so it is the 27th.
   * No card is named; see `release`.
   */
  ...['Premier', 'Eternal'].map((format) => ({
    format,
    effectiveOn: '2026-11-27',
    kind: 'release' as const,
    cardName: 'Icons 2027 Edition',
    slug: null,
    note: 'Icons 2027 Edition becomes tournament legal, a week after its release. Tournaments after it are still filed under Homeworlds.',
  })),
]

/**
 * Rows a corrected date replaced, deleted on every run so the deploy that
 * carries the correction also removes the cut the old date left behind.
 */
const SUPERSEDED: Pick<Seeded, 'format' | 'effectiveOn' | 'cardName'>[] = [
  ...['Premier', 'Eternal'].map((format) => ({
    format,
    effectiveOn: '2026-11-20',
    cardName: 'Icons 2027 Edition',
  })),
]

export default class extends BaseSeeder {
  async run() {
    for (const gone of SUPERSEDED) {
      await FormatChange.query()
        .where('format', gone.format)
        .where('effective_on', gone.effectiveOn)
        .where('card_name', gone.cardName)
        .delete()
    }

    for (const change of CHANGES) {
      /*
       * Looked up here rather than left to the manager's own `resolve`, which
       * only accepts a name that reaches a single printing and so refuses most
       * of these. Written on every run because it is derived, not a correction
       * somebody could have made in the app: there is no field for it there.
       */
      const card =
        change.set && change.number
          ? await Card.query().where('set', change.set).where('number', change.number).first()
          : null

      await FormatChange.updateOrCreate(
        {
          format: change.format,
          effectiveOn: DateTime.fromISO(change.effectiveOn),
          cardName: change.cardName,
        },
        {
          format: change.format,
          effectiveOn: DateTime.fromISO(change.effectiveOn),
          cardName: change.cardName,
          kind: change.kind,
          cardId: card?.id ?? null,
          sourceUrl: change.slug ? `${ARTICLE}/${change.slug}` : null,
          note: change.note,
        }
      )
    }
  }
}
