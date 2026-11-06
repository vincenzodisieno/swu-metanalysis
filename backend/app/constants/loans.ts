/** `out` is copies of yours somebody holds, `in` is somebody's copies you hold. */
export const LOAN_DIRECTIONS = ['out', 'in'] as const

export type LoanDirection = (typeof LOAN_DIRECTIONS)[number]

/** `all`, the default, includes what came back; `open` is only what is still out. */
export const LOAN_STATUSES = ['open', 'all'] as const

export type LoanStatus = (typeof LOAN_STATUSES)[number]

/**
 * Whether a loan is past the day it was due back, read on the reader's
 * calendar day rather than at an instant: due on Friday is late on Saturday,
 * wherever the server is.
 */
export function isOverdue(dueOn: string | null, returned: boolean, today: string): boolean {
  return !returned && dueOn !== null && dueOn < today
}
