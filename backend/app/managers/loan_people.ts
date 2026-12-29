import type Loan from '#models/loan'

/**
 * Somebody on the other end of a loan, as the reader may know them.
 *
 * A borrower is what the lender wrote, an address or a name, and carries no id: one that
 * came and went with the account would tell which addresses have one. The id is there for
 * a lender, and for the borrowers who were once picked from the list of members. `name` is
 * null for a member who never gave one, whose address is nobody else's to read.
 */
export type Person = { id: number | null; name: string | null }

/** Who has the cards, for the person who lent them. */
export function borrowerOf(loan: Loan): Person {
  const written = loan.borrowerEmail ?? loan.borrowerName
  if (written) return { id: null, name: written }
  return { id: loan.borrowerId, name: loan.borrower?.fullName ?? null }
}

/** Whose cards they are, for the person holding them. */
export const lenderOf = (loan: Loan): Person => ({
  id: loan.lenderId,
  name: loan.lender?.fullName ?? null,
})
