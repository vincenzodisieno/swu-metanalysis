import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import Loan from '#models/loan'
import User from '#models/user'
import transactionService from '#services/transaction_service'
import CollectionManager, { NotYoursException } from '#managers/collection_manager'
import { serializeCard, type EntryCardEntry } from '#managers/entry_manager'
import { createLoanValidator } from '#validators/loan'
import localeService from '#services/locale_service'
import type { CardFinish } from '#constants/collection'
import type { CardLocale } from '#constants/cards'

export type LoanEntry = {
  id: number
  quantity: number
  note: string | null
  lentAt: string
  returnedAt: string | null
  open: boolean
  /** Which way this loan runs for the person reading it. */
  direction: 'out' | 'in'
  lender: { id: number; name: string }
  borrower: { id: number; name: string }
  locale: CardLocale
  finish: CardFinish
  card: EntryCardEntry['card']
}

export default class LoanManager {
  /**
   * Both directions in one list, marked.
   *
   * "What did I lend" and "what am I holding" are the same question asked from
   * two sides, and a person who has to look in two places to find out whether
   * they still owe somebody a card will not look at all.
   */
  async list(user: User): Promise<LoanEntry[]> {
    const trx = transactionService.getTransaction()
    const loans = await Loan.query({ client: trx })
      .where((query) => query.where('lenderId', user.id).orWhere('borrowerId', user.id))
      .preload('lender')
      .preload('borrower')
      .preload('collectionItem', (item) =>
        item.preload('card', (card) =>
          localeService.isBase()
            ? card
            : card.preload('translations', (translations) =>
                translations.where('locale', localeService.get())
              )
        )
      )
      // Open first, then by when they went out: a returned loan is history, and
      // history belongs under the thing that is still true.
      .orderByRaw('returned_at is not null')
      .orderBy('lentAt', 'desc')

    return loans.map((loan) => this.serialize(loan, user))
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

    const borrower = await User.query({ client: trx })
      .whereRaw('lower(email) = ?', [data.borrowerEmail.toLowerCase()])
      .first()

    /*
     * The same answer for an address that has no account and one that is your
     * own. Distinguishing them would turn the form into a way to ask "does this
     * person have an account here", which is the thing the address was chosen
     * over a picker to avoid.
     */
    if (!borrower || borrower.id === user.id) {
      throw new Exception('Nobody else here uses that address', {
        status: 422,
        code: 'E_NO_BORROWER',
      })
    }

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
        borrowerId: borrower.id,
        quantity: data.quantity,
        note: data.note ?? null,
        lentAt: DateTime.now(),
        returnedAt: null,
      },
      { client: trx }
    )

    return this.detail(user, loan.id)
  }

  /**
   * Marks the copies back in the owner's hands.
   *
   * The lender's to record, not the borrower's, for the reason create() is:
   * the record describes where the owner's cards are, and only they know that
   * the cards are actually back.
   */
  async markReturned(user: User, id: number | string): Promise<LoanEntry> {
    const trx = transactionService.getTransaction()
    const loan = await Loan.query({ client: trx })
      .where('id', Number(id))
      .where('lenderId', user.id)
      .first()

    if (!loan) throw new NotYoursException()

    if (loan.returnedAt === null) {
      await loan.merge({ returnedAt: DateTime.now() }).useTransaction(trx).save()
    }

    return this.detail(user, loan.id)
  }

  private async detail(user: User, id: number): Promise<LoanEntry> {
    const trx = transactionService.getTransaction()
    const loan = await Loan.query({ client: trx })
      .where('id', id)
      .preload('lender')
      .preload('borrower')
      .preload('collectionItem', (item) =>
        item.preload('card', (card) =>
          localeService.isBase()
            ? card
            : card.preload('translations', (translations) =>
                translations.where('locale', localeService.get())
              )
        )
      )
      .firstOrFail()

    return this.serialize(loan, user)
  }

  private serialize(loan: Loan, reader: User): LoanEntry {
    const item = loan.collectionItem

    return {
      id: loan.id,
      quantity: loan.quantity,
      note: loan.note,
      lentAt: loan.lentAt.toISO()!,
      returnedAt: loan.returnedAt?.toISO() ?? null,
      open: loan.returnedAt === null,
      direction: loan.lenderId === reader.id ? 'out' : 'in',
      lender: { id: loan.lenderId, name: loan.lender?.fullName ?? loan.lender?.email ?? '' },
      borrower: {
        id: loan.borrowerId,
        name: loan.borrower?.fullName ?? loan.borrower?.email ?? '',
      },
      locale: item?.locale,
      finish: item?.finish,
      card: serializeCard(item?.card ?? null),
    }
  }
}
