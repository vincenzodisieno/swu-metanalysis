import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import Loan from '#models/loan'
import User from '#models/user'
import transactionService from '#services/transaction_service'
import CollectionManager, { NotYoursException } from '#managers/collection_manager'
import { serializeCard, withTranslation, type EntryCardEntry } from '#managers/entry_manager'
import { createLoanValidator } from '#validators/loan'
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
  /** `id` is null for a borrower who has no account here; the name still stands. */
  borrower: { id: number | null; name: string }
  locale: CardLocale
  variantType: string
  set: string
  number: string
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
      // Left off for an outsider, who has no row to preload.
      .preload('borrower')
      .preload('collectionItem', (item) =>
        item.preload('cardVariant', (variant) => variant.preload('card', withTranslation))
      )
      // Open first, then by when they went out: a returned loan is history, and
      // history belongs under the thing that is still true.
      .orderByRaw('returned_at is not null')
      .orderBy('lentAt', 'desc')

    return loans.map((loan) => this.serialize(loan, user))
  }

  /** Everyone but the reader, by name, for the borrower picker. */
  async people(user: User): Promise<{ id: number; name: string }[]> {
    const users = await User.query({ client: transactionService.getTransaction() })
      .whereNot('id', user.id)
      .orderBy('fullName', 'asc')
      .select('id', 'fullName', 'email')

    return users.map((row) => ({
      id: row.id,
      // The address is the fallback and never the label: it is the one thing
      // here nobody agreed to show the rest of the site.
      name: row.fullName ?? row.email.split('@')[0],
    }))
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

    if (!data.borrowerId === !data.borrowerName) {
      throw new Exception('Name a member or somebody else, not both and not neither', {
        status: 422,
        code: 'E_BORROWER_UNCLEAR',
      })
    }

    if (data.borrowerId === user.id) {
      throw new Exception('You cannot lend cards to yourself', {
        status: 422,
        code: 'E_SELF_LOAN',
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
        borrowerId: data.borrowerId ?? null,
        borrowerName: data.borrowerName ?? null,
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
        item.preload('cardVariant', (variant) => variant.preload('card', withTranslation))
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
        name: loan.borrowerName ?? loan.borrower?.fullName ?? loan.borrower?.email ?? '',
      },
      locale: item?.locale,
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
