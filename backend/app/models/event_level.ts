import { EventLevelSchema } from '#database/schema'

export default class EventLevel extends EventLevelSchema {}

/** What an administrator may write: a type and where it sits. */
export const EVENT_LEVEL_CREATE_FIELDS = ['type', 'rank'] as const

export const EVENT_LEVEL_READ_FIELDS = ['type', 'rank'] as const
