export type BaseArchetype =
  | 'Vigilance'
  | 'Command'
  | 'Aggression'
  | 'Cunning'
  | 'Unknown'
  | 'Security Complex'
  | 'Energy Conversion Lab'
  | 'Tarkintown'
  | 'Jedha City'
  | 'Pau City'
  | 'Droid Manufactory'
  | 'Shadow Collective Camp'
  | 'Petranaki Arena'
  | 'Colossus'
  | 'Data Vault'
  | 'Thermal Oscillator'
  | 'Nabat Village'
  | 'Lake Country'
  | 'Vigilance Force'
  | 'Command Force'
  | 'Aggression Force'
  | 'Cunning Force'
  | 'Vergence Temple'
  | 'Mystic Monastery'
  | 'Temple of Destruction'
  | 'Tomb of Eilram'
  | 'Vigilance Splash'
  | 'Command Splash'
  | 'Aggression Splash'
  | 'Cunning Splash'
  | 'Alliance Outpost'
  | 'Great Pit of Carkoon'
  | 'Shipbreaking Yard'
  | 'Citadel Research Center'
  | 'First Battle Memorial'
  | "Dooku's Palace"
  | "Executioner's Arena"
  | 'Sundari Palace'
  | 'Echo Caverns'
  | 'Forward Command Post'

export const BASE_ARCHETYPE_MAP: Record<string, BaseArchetype> = {
  'Unknown': 'Unknown',

  'Security Complex': 'Security Complex',
  'Capital City': 'Vigilance',
  'Dagobah Swamp': 'Vigilance',
  'Energy Conversion Lab': 'Energy Conversion Lab',
  'Command Center': 'Command',
  'Echo Base': 'Command',
  'Tarkintown': 'Tarkintown',
  'Catacombs of Cadera': 'Aggression',
  'Kestro City': 'Aggression',
  'Jedha City': 'Jedha City',
  "Administrator's Tower": 'Cunning',
  'Chopper Base': 'Cunning',

  'Remnant Science Facility': 'Vigilance',
  'Remote Village': 'Vigilance',
  "Maz Kanata's Castle": 'Command',
  'Nevarro City': 'Command',
  'Death Watch Hideout': 'Aggression',
  'Spice Mines': 'Aggression',
  'Coronet City': 'Cunning',
  "Jabba's Palace": 'Cunning',

  'Pau City': 'Pau City',
  'Sundari': 'Vigilance',
  'The Crystal City': 'Vigilance',
  'Droid Manufactory': 'Droid Manufactory',
  'Lair of Grievous': 'Command',
  'Tipoca City': 'Command',
  'Shadow Collective Camp': 'Shadow Collective Camp',
  'KCM Mining Facility': 'Aggression',
  'The Nest': 'Aggression',
  'Petranaki Arena': 'Petranaki Arena',
  'Level 1313': 'Cunning',
  'Pyke Palace': 'Cunning',

  'City in the Clouds': 'Vigilance',
  'Shield Generator Complex': 'Vigilance',
  'Colossus': 'Colossus',
  'Resistance Headquarters': 'Command',
  'Theed Palace': 'Command',
  'Data Vault': 'Data Vault',
  'Thermal Oscillator': 'Thermal Oscillator',
  'Massassi Temple': 'Aggression',
  'Nadiri Dockyards': 'Aggression',
  'Nabat Village': 'Nabat Village',
  'Mos Eisley': 'Cunning',
  'Lake Country': 'Lake Country',

  'Vergence Temple': 'Vergence Temple',
  'Nightsister Lair': 'Vigilance Force',
  'Shadowed Undercity': 'Vigilance Force',
  'Mystic Monastery': 'Mystic Monastery',
  'Jedi Temple': 'Command Force',
  'Starlight Temple': 'Command Force',
  'Temple of Destruction': 'Temple of Destruction',
  'Fortress Vader': 'Aggression Force',
  'Strangled Cliffs': 'Aggression Force',
  'Tomb of Eilram': 'Tomb of Eilram',
  'Crystal Caves': 'Cunning Force',
  'The Holy City': 'Cunning Force',

  'Rix Road': 'Vigilance',
  'Uscru Entertainment District': 'Vigilance',
  'Republic City': 'Command',
  'Senate Rotunda': 'Command',
  'Imperial Prison Complex': 'Aggression',
  'Naval Intelligence HQ': 'Aggression',
  'Amnesty Housing': 'Cunning',
  'Mount Tantiss': 'Cunning',

  "Daimyo's Palace": 'Vigilance Splash',
  'Coaxium Mine': 'Vigilance Splash',
  'Alliance Outpost': 'Alliance Outpost',
  'Aldhani Garrison': 'Command Splash',
  'Imperial Command Complex': 'Command Splash',
  'Great Pit of Carkoon': 'Great Pit of Carkoon',
  'Shipbreaking Yard': 'Shipbreaking Yard',
  'Contested Caverns': 'Aggression Splash',
  'Stygeon Spire': 'Aggression Splash',
  'Citadel Research Center': 'Citadel Research Center',
  'Canto Bight': 'Cunning Splash',
  'Partisan Hideout': 'Cunning Splash',

  'Fortress of the Great Mothers': 'Vigilance',
  'Nevarro City, Restored': 'Vigilance',
  "Emperor's Throne Room": 'Command',
  'Kryze Castle': 'Command',
  'Ancient Henge': 'Aggression',
  'Dragonsnake Bog': 'Aggression',
  "Emperor's Observatory": 'Cunning',
  'Freetown': 'Cunning',

  'First Battle Memorial': 'First Battle Memorial',
  "Dooku's Palace": "Dooku's Palace",
  "Executioner's Arena": "Executioner's Arena",
  'Sundari Palace': 'Sundari Palace',

  'Echo Caverns': 'Echo Caverns',
  'Forward Command Post': 'Forward Command Post',
} as const

export type BaseColor = 'blue' | 'green' | 'red' | 'yellow' | 'gray'

export const BASE_COLOR_MAP: Record<BaseArchetype, BaseColor> = {
  'Unknown': 'gray',
  'Vigilance': 'blue',
  'Command': 'green',
  'Aggression': 'red',
  'Cunning': 'yellow',

  'Security Complex': 'blue',
  'Energy Conversion Lab': 'green',
  'Tarkintown': 'red',
  'Jedha City': 'yellow',

  'Pau City': 'blue',
  'Droid Manufactory': 'green',
  'Shadow Collective Camp': 'red',
  'Petranaki Arena': 'yellow',

  'Vergence Temple': 'blue',
  'Mystic Monastery': 'green',
  'Temple of Destruction': 'red',
  'Tomb of Eilram': 'yellow',

  'Colossus': 'blue',
  'Data Vault': 'green',
  'Thermal Oscillator': 'red',
  'Nabat Village': 'yellow',
  'Lake Country': 'gray',

  'Vigilance Force': 'blue',
  'Command Force': 'green',
  'Aggression Force': 'red',
  'Cunning Force': 'yellow',

  'Alliance Outpost': 'blue',
  'Great Pit of Carkoon': 'green',
  'Shipbreaking Yard': 'red',
  'Citadel Research Center': 'yellow',
  'Vigilance Splash': 'blue',
  'Command Splash': 'green',
  'Aggression Splash': 'red',
  'Cunning Splash': 'yellow',

  'First Battle Memorial': 'blue',
  "Dooku's Palace": 'green',
  "Executioner's Arena": 'red',
  'Sundari Palace': 'yellow',

  'Echo Caverns': 'yellow',
  'Forward Command Post': 'blue',
}

/**
 * Playable sets in release order, which is also the order the catalog import
 * walks them in. IBH (Intro Battle: Hoth) and TS26 (Twin Suns 2026) are small
 * standalone releases rather than main expansions, but their cards are legal
 * and turn up in decklists, so a catalog without them leaves those rows with
 * no art and no cost.
 */
export const SET_IN_ORDER = [
  'SOR',
  'SHD',
  'TWI',
  'JTL',
  'LOF',
  'IBH',
  'SEC',
  'LAW',
  'TS26',
  'ASH',
] as const

export type SwuSet = (typeof SET_IN_ORDER)[number]
