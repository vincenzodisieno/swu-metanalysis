import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import Loan from '#models/loan'
import User from '#models/user'
import transactionService from '#services/transaction_service'
import CollectionManager, { NotYoursException } from '#managers/collection_manager'
import { borrowerOf, lenderOf, type Person } from '#managers/loan_people'
import { serializeCard, withTranslation, type EntryCardEntry } from '#managers/entry_manager'
import {
  createLoanValidator,
  listLoansValidator,
  returnLoanValidator,
  updateLoanValidator,
} from '#validators/loan'
import type { CardLocale } from '#constants/cards'
import { isOverdue, type LoanDirection } from '#constants/loans'

export type LoanEntry = {
  id: number
  quantity: number
  note: string | null
  lentAt: string
  returnedAt: string | null
  /** The day the copies are expected back, `YYYY-MM-DD`; null for no date. */
  dueOn: string | null
  open: boolean
  /** Still out, and past the day it was due. */
  overdue: boolean
  /** Which way this loan runs for the person reading it. */
  direction: LoanDirection
  lender: Person
  borrower: Person
  locale: CardLocale | null
  variantType: string
  set: string
  number: string
  card: EntryCardEntry['card']
}

/** Somebody on the other end of the reader's loans, with what is between them. */
export type LoanCounterpart = Person & {
  direction: LoanDirection
  /** Copies out right now. */
  open: number
  /** Loans ever, the returned ones included. */
  loans: number
  overdue: number
  lastLentAt: string
  /** To lend to them again without writing them again; see LoanManager.create. */
  lastLoanId: number
}

type Borrower = Pick<Loan, 'borrowerId' | 'borrowerEmail' | 'borrowerName'>
type NamedBorrower = { borrowerEmail?: string; borrowerName?: string; sameAsLoan?: number }

const today = () => DateTime.now().toISODate()!

export default class LoanManager {
  /**
   * Both directions in one list, marked, narrowed as asked.
   *
   * "What did I lend" and "what am I holding" are the same question asked from
   * two sides, and a person who has to look in two places to find out whether
   * they still owe somebody a card will not look at all.
   */
  async list(user: User, filters: unknown = {}): Promise<LoanEntry[]> {
    const { direction, status, personId, personName } = await listLoansValidator.validate(filters)
    const trx = transactionService.getTransaction()

    const query = Loan.query({ client: trx })
      .where((scope) => {
        if (direction !== 'in') scope.orWhere('lenderId', user.id)
        if (direction !== 'out') scope.orWhere('borrowerId', user.id)
      })
      .preload('lender')
      // Left off for an outsider, who has no row to preload.
      .preload('borrower')
      .preload('collectionItem', (item) =>
        item.preload('cardVariant', (variant) => variant.preload('card', withTranslation))
      )
      // Open first, then by when they went out: a returned loan is history, and
      // history belongs under the thing that is still true.
      .orderByRaw('returned_at is not null')
      .orderBy('lentAt', 'desc')

    // History by default, as the list always answered: `open` is the narrowing.
    if (status === 'open') query.whereNull('returnedAt')

    /*
     * One person, from either side: as a borrower of the reader's cards, or as
     * the lender of the ones the reader holds. Never somebody else's loans to a
     * third party - the scope above has already kept the reader on one end.
     *
     * A loan with an address or a name on it never answers to an id: asked for one account
     * after the other, it would say whose the address is.
     */
    if (personId !== undefined) {
      query.where((person) =>
        person
          .where((out) =>
            out
              .where('lenderId', user.id)
              .where('borrowerId', personId)
              .whereNull('borrowerEmail')
              .whereNull('borrowerName')
          )
          .orWhere((into) => into.where('borrowerId', user.id).where('lenderId', personId))
      )
    } else if (personName) {
      query
        .where('lenderId', user.id)
        .whereRaw('lower(coalesce(borrower_email, borrower_name)) = lower(?)', [personName])
    }

    const loans = await query
    return loans.map((loan) => this.serialize(loan, user))
  }

  /**
   * Everyone the reader has lent to or borrowed from, with the running totals.
   *
   * The history with one person is what a lender wants in front of them before
   * handing over another card - who still has three of mine, who is a month
   * late - and it is a grouping of the list rather than a table of its own, so
   * nothing has to be kept in step with it.
   */
  async counterparts(user: User): Promise<LoanCounterpart[]> {
    const trx = transactionService.getTransaction()
    const loans = await Loan.query({ client: trx })
      .where((scope) => scope.where('lenderId', user.id).orWhere('borrowerId', user.id))
      .preload('lender')
      .preload('borrower')

    const now = today()
    const byKey = new Map<string, LoanCounterpart>()

    for (const loan of loans) {
      const direction: LoanDirection = loan.lenderId === user.id ? 'out' : 'in'
      const { id, name } = direction === 'out' ? borrowerOf(loan) : lenderOf(loan)
      // A member with no name whose account is gone: nothing is left to tell them apart by.
      if (id === null && name === null) continue

      const key = `${direction}:${id ?? `name:${name!.toLowerCase()}`}`
      const open = loan.returnedAt === null
      const lentAt = loan.lentAt.toISO()!

      const entry = byKey.get(key) ?? {
        direction,
        id,
        name,
        open: 0,
        loans: 0,
        overdue: 0,
        lastLentAt: lentAt,
        lastLoanId: loan.id,
      }
      entry.loans += 1
      if (open) entry.open += loan.quantity
      if (isOverdue(loan.dueOn?.toISODate() ?? null, !open, now)) entry.overdue += 1
      if (lentAt > entry.lastLentAt) {
        entry.lastLentAt = lentAt
        entry.lastLoanId = loan.id
      }
      byKey.set(key, entry)
    }

    // Who still has something first, then the most recent: a settled account
    // is history, and a lender opening this is looking for what is outstanding.
    return [...byKey.values()].sort(
      (a, b) =>
        Number(b.open > 0) - Number(a.open > 0) ||
        b.overdue - a.overdue ||
        b.lastLentAt.localeCompare(a.lastLentAt)
    )
  }

  /**
   * Records that copies have changed hands.
   *
   * Written by the owner, and only against their own item: the question this
   * answers is "where are my cards", which is the owner's to answer. A borrower
   * who could enter loans could also enter one nobody agreed to.
   */
  async create(user: User, payload: unknown): Promise<LoanEntry> {
    const data = await createLoanValidator.validate(payload)
    const trx = transactionService.getTransaction()

    const collection = new CollectionManager()
    const item = await collection.own(user, data.collectionItemId)

    const borrower = await this.borrowerFrom(user, data)

    const available = item.quantity - (await collection.openLoanQuantity(item.id))
    if (data.quantity > available) {
      throw new Exception(`Only ${available} of these are free to lend`, {
        status: 422,
        code: 'E_NOT_ENOUGH_COPIES',
      })
    }

    const loan = await Loan.create(
      {
        collectionItemId: item.id,
        lenderId: user.id,
        ...borrower,
        quantity: data.quantity,
        note: data.note ?? null,
        lentAt: DateTime.now(),
        returnedAt: null,
        dueOn: data.dueOn ? DateTime.fromISO(data.dueOn) : null,
      },
      { client: trx }
    )

    return this.detail(user, loan.id)
  }

  /** The date it is due back, moved or taken away; the lender's to change. */
  async update(user: User, id: number | string, payload: unknown): Promise<LoanEntry> {
    const { dueOn } = await updateLoanValidator.validate(payload)
    const loan = await this.lent(user, id)

    await loan
      .merge({ dueOn: dueOn ? DateTime.fromISO(dueOn) : null })
      .useTransaction(transactionService.getTransaction())
      .save()

    return this.detail(user, loan.id)
  }

  /**
   * Marks copies back in the owner's hands, all of them or some.
   *
   * Some is a split, not a smaller number: the returned copies become a loan of
   * their own, closed today, and the rest stay open under the original row. The
   * alternative - lowering the quantity - would erase that two of the three
   * ever left, which is the history the per-person view reads.
   *
   * The lender's to record, not the borrower's, for the reason create() is:
   * the record describes where the owner's cards are, and only they know that
   * the cards are actually back.
   */
  async markReturned(user: User, id: number | string, payload: unknown = {}): Promise<LoanEntry> {
    const { quantity } = await returnLoanValidator.validate(payload)
    const trx = transactionService.getTransaction()
    const loan = await this.lent(user, id)

    if (loan.returnedAt !== null) return this.detail(user, loan.id)

    if (quantity !== undefined && quantity > loan.quantity) {
      throw new Exception(`Only ${loan.quantity} of these are out`, {
        status: 422,
        code: 'E_RETURN_TOO_MANY',
      })
    }

    if (quantity === undefined || quantity === loan.quantity) {
      await loan.merge({ returnedAt: DateTime.now() }).useTransaction(trx).save()
      return this.detail(user, loan.id)
    }

    await loan
      .merge({ quantity: loan.quantity - quantity })
      .useTransaction(trx)
      .save()
    const back = await Loan.create(
      {
        collectionItemId: loan.collectionItemId,
        lenderId: loan.lenderId,
        borrowerId: loan.borrowerId,
        borrowerEmail: loan.borrowerEmail,
        borrowerName: loan.borrowerName,
        quantity,
        note: loan.note,
        lentAt: loan.lentAt,
        dueOn: loan.dueOn,
        returnedAt: DateTime.now(),
      },
      { client: trx }
    )

    return this.detail(user, back.id)
  }

  /**
   * Takes a loan off the page of whoever it was addressed to, who does not recognise it.
   *
   * Anybody can write anybody's address. The lender keeps their record exactly as it was:
   * being told would say that the address has an account.
   */
  async disown(user: User, id: number | string): Promise<void> {
    const loan = await Loan.query({ client: transactionService.getTransaction() })
      .where('id', Number(id))
      .where('borrowerId', user.id)
      .first()
    if (!loan) throw new NotYoursException()

    const written = loan.borrowerEmail ?? loan.borrowerName
    await loan
      // The lender once picked them by this name, and it is all they would be left with.
      .merge({ borrowerId: null, ...(written ? {} : { borrowerName: user.fullName }) })
      .useTransaction(transactionService.getTransaction())
      .save()
  }

  /** Who the cards go to, however the lender said it. */
  private async borrowerFrom(user: User, named: NamedBorrower): Promise<Borrower> {
    const { borrowerEmail, borrowerName, sameAsLoan } = named
    const ways = [borrowerEmail, borrowerName, sameAsLoan].filter((way) => way !== undefined)
    if (ways.length !== 1) {
      throw new Exception('Say who the cards go to, and say it once', {
        status: 422,
        code: 'E_BORROWER_UNCLEAR',
      })
    }

    if (borrowerEmail) return this.addressed(user, borrowerEmail)
    if (borrowerName) return { borrowerId: null, borrowerEmail: null, borrowerName }

    const before = await this.lent(user, sameAsLoan!)
    if (before.borrowerEmail) return this.addressed(user, before.borrowerEmail)
    return {
      borrowerId: before.borrowerId,
      borrowerEmail: null,
      borrowerName: before.borrowerName,
    }
  }

  /** An address, and the account behind it if there is one: which it is stays between us. */
  private async addressed(user: User, address: string): Promise<Borrower> {
    if (address.toLowerCase() === user.email.toLowerCase()) {
      throw new Exception('You cannot lend cards to yourself', {
        status: 422,
        code: 'E_SELF_LOAN',
      })
    }

    const account = await User.query({ client: transactionService.getTransaction() })
      .whereRaw('lower(email) = lower(?)', [address])
      .whereNotNull('emailVerifiedAt')
      .where('isGuest', false)
      .first()
    return { borrowerId: account?.id ?? null, borrowerEmail: address, borrowerName: null }
  }

  /** The loan, only if the reader is the one who lent it; see NotYoursException. */
  private async lent(user: User, id: number | string): Promise<Loan> {
    const loan = await Loan.query({ client: transactionService.getTransaction() })
      .where('id', Number(id))
      .where('lenderId', user.id)
      .first()

    if (!loan) throw new NotYoursException()
    return loan
  }

  private async detail(user: User, id: number): Promise<LoanEntry> {
    const trx = transactionService.getTransaction()
    const loan = await Loan.query({ client: trx })
      .where('id', id)
      .preload('lender')
      .preload('borrower')
      .preload('collectionItem', (item) =>
        item.preload('cardVariant', (variant) => variant.preload('card', withTranslation))
      )
      .firstOrFail()

    return this.serialize(loan, user)
  }

  serialize(loan: Loan, reader: User): LoanEntry {
    const item = loan.collectionItem
    const dueOn = loan.dueOn?.toISODate() ?? null

    return {
      id: loan.id,
      quantity: loan.quantity,
      note: loan.note,
      lentAt: loan.lentAt.toISO()!,
      returnedAt: loan.returnedAt?.toISO() ?? null,
      dueOn,
      open: loan.returnedAt === null,
      overdue: isOverdue(dueOn, loan.returnedAt !== null, today()),
      direction: loan.lenderId === reader.id ? 'out' : 'in',
      lender: lenderOf(loan),
      borrower: borrowerOf(loan),
      locale: item?.locale ?? null,
      /* The publisher's own word for the printing: `Weekly Play`, `Hyperspace
         Foil`. It is what tells a promo from an expansion copy, which is the
         thing a borrower needs to hand back. */
      variantType: item?.cardVariant?.variantType ?? 'Standard',
      set: item?.cardVariant?.set ?? '',
      number: item?.cardVariant?.number ?? '',
      card: item?.cardVariant?.card
        ? {
            ...serializeCard(item.cardVariant.card)!,
            frontArt: item.cardVariant.frontArt,
            backArt: item.cardVariant.backArt,
          }
        : null,
    }
  }
}
