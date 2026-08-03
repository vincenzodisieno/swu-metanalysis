import type { ScheduleBuilder } from '@adonisjs/queue'
import ImportMeleeTournaments from '#jobs/import_melee_tournaments'

export type JobFieldType = 'text' | 'date' | 'daterange'

export type JobField = {
  name: string
  label: string
  type: JobFieldType
  required?: boolean
  placeholder?: string
  hint?: string
}

export type JobDefinition = {
  key: string
  label: string
  job: {
    dispatch(payload: any): PromiseLike<{ jobId: string }>
    schedule(payload: any): ScheduleBuilder
  }
  fields: JobField[]
}

export const JOB_DEFINITIONS: JobDefinition[] = [
  {
    key: 'import-melee',
    label: 'Melee import',
    job: ImportMeleeTournaments,
    fields: [
      {
        name: 'dateRange',
        label: 'Date range',
        type: 'daterange',
        hint: 'Optional. Defaults to yesterday. Max 90 days.',
      },
      {
        name: 'targetMeleeLinks',
        label: 'Melee links',
        type: 'text',
        hint: 'Optional. Comma-separated melee.gg links to restrict the import',
      },
    ],
  },
]

export function findJobDefinition(key: string): JobDefinition | undefined {
  return JOB_DEFINITIONS.find((definition) => definition.key === key)
}
