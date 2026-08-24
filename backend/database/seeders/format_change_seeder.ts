import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { DateTime } from 'luxon'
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
 * Deliberately absent: `Cad Banned` (24 August 2026). That announcement names no
 * effective date at all, and inventing one would move whichever tournaments fall
 * in the gap into the wrong metagame without anyone being able to see it happen.
 * It is the first row to add by hand.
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
  cardName: string
  slug: string
  note: string
}

const CHANGES: Seeded[] = [
  {
    format: 'Premier',
    effectiveOn: '2024-11-08',
    kind: 'suspension',
    cardName: 'Boba Fett',
    slug: 'a-leader-suspended',
    note: 'Collecting the Bounty (Spark of Rebellion) - the leader, not the unit.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-04-11',
    kind: 'suspension',
    cardName: 'Triple Dark Raid',
    slug: 'suspension-update-april-2025',
    note: 'Shadows of the Galaxy, 194.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-04-11',
    kind: 'suspension',
    cardName: 'Jango Fett',
    slug: 'suspension-update-april-2025',
    note: 'Twilight of the Republic, 16.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-04-11',
    kind: 'suspension',
    cardName: 'DJ',
    slug: 'suspension-update-april-2025',
    note: 'Shadows of the Galaxy, 213.',
  },
  {
    format: 'Premier',
    effectiveOn: '2025-09-22',
    kind: 'suspension',
    cardName: 'Force Throw',
    slug: 'throwing-the-meta-for-a-loop',
    note: 'Spark of Rebellion, 167.',
  },
  {
    format: 'Eternal',
    effectiveOn: '2026-04-24',
    kind: 'suspension',
    cardName: 'War Juggernaut',
    slug: 'eternal-format-update-april-2026',
    note: 'Jump to Lightspeed, 170. The first suspensions in Eternal.',
  },
  {
    format: 'Eternal',
    effectiveOn: '2026-04-24',
    kind: 'suspension',
    cardName: 'IG-2000',
    slug: 'eternal-format-update-april-2026',
    note: 'Jump to Lightspeed, 140.',
  },
]

export default class extends BaseSeeder {
  async run() {
    for (const change of CHANGES) {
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
          sourceUrl: `${ARTICLE}/${change.slug}`,
          note: change.note,
        }
      )
    }
  }
}
