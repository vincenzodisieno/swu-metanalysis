/**
 * The pieces of Discord's interactions protocol this app answers, and the commands it
 * offers there. Numbers rather than names, because that is what Discord sends.
 */
export const INTERACTION = { ping: 1, command: 2, autocomplete: 4 } as const

export const INTERACTION_REPLY = { pong: 1, deferredMessage: 5, autocomplete: 8 } as const

/** Discord refuses a longer list of suggestions, and a longer value in one of them. */
export const MOST_CHOICES = 25
export const CHOICE_LIMIT = 100

export type DiscordOption = { name: string; value?: string | number; focused?: boolean }

/** What this app reads of an interaction; Discord sends a good deal more. */
export type DiscordInteraction = {
  type: number
  /** Names the message to fill in later; good for a quarter of an hour. */
  token?: string
  application_id?: string
  locale?: string
  data?: { name?: string; options?: DiscordOption[] }
}

const TEXT_OPTION = 3

/** In a server or in a private chat, installed by a server or by a single person. */
const EVERYWHERE = { integration_types: [0, 1], contexts: [0, 1, 2] }

const deckOption = (name: string, english: string, italian: string) => ({
  type: TEXT_OPTION,
  name,
  description: english,
  description_localizations: { it: italian },
  required: true,
  autocomplete: true,
})

/** What `node ace discord:register` hands to Discord. */
export const DISCORD_COMMANDS = [
  {
    name: 'meta',
    description: 'The most played decks of the current set, with their win rates',
    description_localizations: {
      it: 'I mazzi più giocati del set attuale, con le loro percentuali di vittoria',
    },
    ...EVERYWHERE,
  },
  {
    name: 'deck',
    name_localizations: { it: 'mazzo' },
    description: 'How a deck is doing, and its best and worst matchups',
    description_localizations: {
      it: 'Come sta andando un mazzo, con i suoi matchup migliori e peggiori',
    },
    options: [deckOption('name', 'The leader or the base', 'Il leader o la base')],
    ...EVERYWHERE,
  },
  {
    name: 'matchup',
    description: 'How two decks have done against each other',
    description_localizations: { it: "Com'è andata tra due mazzi" },
    options: [
      deckOption('deck', 'Your deck', 'Il tuo mazzo'),
      deckOption('opponent', "The opponent's deck", "Il mazzo dell'avversario"),
    ],
    ...EVERYWHERE,
  },
] as const
