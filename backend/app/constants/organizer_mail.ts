/**
 * The languages the reminder is written in, beyond English.
 *
 * Only the ones covering enough of the calendar to be worth maintaining, and
 * only ones written out in full rather than machine-translated: a message asking
 * a stranger for a favour is the wrong place for prose nobody proofread.
 * Everywhere else gets the English half alone, which is what melee itself is in.
 */
export const MAIL_LOCALES = ['it', 'fr', 'es', 'de', 'pt'] as const

export type MailLocale = (typeof MAIL_LOCALES)[number]

/**
 * Where an event was held, and therefore which language its organizer most
 * likely reads.
 *
 * A guess about a person from a country, which is why English is always sent
 * too rather than instead: being written to in the wrong language is a small
 * annoyance, being written to in a language you do not read is a dead letter.
 *
 * Countries absent from here are not oversights - they are the ones whose
 * language has no translation below.
 */
export const COUNTRY_LOCALE: Record<string, MailLocale> = {
  Italy: 'it',
  France: 'fr',
  Belgium: 'fr',
  Spain: 'es',
  Mexico: 'es',
  Argentina: 'es',
  Chile: 'es',
  Peru: 'es',
  Colombia: 'es',
  Uruguay: 'es',
  Germany: 'de',
  Austria: 'de',
  Switzerland: 'de',
  Brazil: 'pt',
  Portugal: 'pt',
}

/**
 * What came back, when somebody bothered to record it.
 *
 * Silence is not one of these: an unanswered message stays null, because most of
 * them will never be answered and reading that as a refusal would stop anyone
 * from ever asking again.
 */
export const MAIL_OUTCOMES = ['yes', 'no'] as const

export type MailOutcome = (typeof MAIL_OUTCOMES)[number]

export type MailCopy = {
  subject: (events: number) => string
  greeting: string
  /** Thanks for the event, before asking them for anything. */
  opener: (events: number) => string
  listIntro: (events: number) => string
  /** What the missing standings mean for whoever is writing. */
  cannot: (events: number) => string
  ask: (events: number) => string
  thanks: string
  signoff: string
}

/**
 * The message itself.
 *
 * A person asking about an event, not a service announcing a collection. It
 * opens by thanking them, names the events, says plainly that the leaderboard
 * cannot be seen, and asks whether the standings could be generated - and it
 * does not explain what the results are used for, because that is not why anyone
 * would want them published.
 *
 * Nothing here tells them anything: the standings are theirs to publish or not,
 * and whoever reads this owes nobody a reply.
 */
export const MAIL_COPY: Record<'en' | MailLocale, MailCopy> = {
  en: {
    subject: (events) =>
      events === 1 ? 'Final standings on Melee' : `Final standings on Melee for ${events} events`,
    greeting: 'Hello,',
    opener: (events) =>
      events === 1
        ? 'first of all, thank you for running this event.'
        : 'first of all, thank you for running these events.',
    listIntro: (events) =>
      events === 1
        ? 'I noticed that the final standings for this event have not yet been generated or published on Melee:'
        : 'I noticed that the final standings for these events have not yet been generated or published on Melee:',
    cannot: (events) =>
      events === 1
        ? 'Because it has not been finalised in the system, the final leaderboard is not visible.'
        : 'Because they have not been finalised in the system, the final leaderboards are not visible.',
    ask: (events) =>
      events === 1
        ? 'Would it be possible for the tournament organizer to log into Melee and generate the final standings for it?'
        : 'Would it be possible for the tournament organizer to log into Melee and generate the final standings for them?',
    thanks: 'Thank you very much for your time, and for the work you do for the game.',
    signoff: 'Best regards,',
  },
  it: {
    subject: (events) =>
      events === 1
        ? 'Classifica finale su Melee'
        : `Classifica finale su Melee per ${events} eventi`,
    greeting: 'Salve,',
    opener: (events) =>
      events === 1
        ? 'prima di tutto, grazie per aver organizzato questo evento.'
        : 'prima di tutto, grazie per aver organizzato questi eventi.',
    listIntro: (events) =>
      events === 1
        ? 'Ho notato che la classifica finale di questo evento non è ancora stata generata o pubblicata su Melee:'
        : 'Ho notato che le classifiche finali di questi eventi non sono ancora state generate o pubblicate su Melee:',
    cannot: (events) =>
      events === 1
        ? 'Non essendo stata finalizzata nel sistema, la classifica non è visibile.'
        : 'Non essendo state finalizzate nel sistema, le classifiche non sono visibili.',
    ask: (events) =>
      events === 1
        ? "Sarebbe possibile per l'organizzatore accedere a Melee e generare la classifica finale?"
        : "Sarebbe possibile per l'organizzatore accedere a Melee e generare le classifiche finali?",
    thanks: 'Grazie mille per il tempo dedicato e per il lavoro che fate per il gioco.',
    signoff: 'Cordiali saluti,',
  },
  fr: {
    subject: (events) =>
      events === 1
        ? 'Classement final sur Melee'
        : `Classement final sur Melee pour ${events} événements`,
    greeting: 'Bonjour,',
    opener: (events) =>
      events === 1
        ? "tout d'abord, merci d'avoir organisé cet événement."
        : "tout d'abord, merci d'avoir organisé ces événements.",
    listIntro: (events) =>
      events === 1
        ? "J'ai remarqué que le classement final de cet événement n'a pas encore été généré ni publié sur Melee :"
        : "J'ai remarqué que les classements finaux de ces événements n'ont pas encore été générés ni publiés sur Melee :",
    cannot: (events) =>
      events === 1
        ? "N'ayant pas été finalisé dans le système, le classement n'est pas visible."
        : "N'ayant pas été finalisés dans le système, les classements ne sont pas visibles.",
    ask: (events) =>
      events === 1
        ? "Serait-il possible que l'organisateur se connecte à Melee et génère le classement final ?"
        : "Serait-il possible que l'organisateur se connecte à Melee et génère les classements finaux ?",
    thanks: 'Merci beaucoup pour votre temps et pour le travail que vous faites pour le jeu.',
    signoff: 'Cordialement,',
  },
  es: {
    subject: (events) =>
      events === 1
        ? 'Clasificación final en Melee'
        : `Clasificación final en Melee de ${events} eventos`,
    greeting: 'Hola:',
    opener: (events) =>
      events === 1
        ? 'antes de nada, gracias por organizar este evento.'
        : 'antes de nada, gracias por organizar estos eventos.',
    listIntro: (events) =>
      events === 1
        ? 'He visto que la clasificación final de este evento todavía no se ha generado ni publicado en Melee:'
        : 'He visto que las clasificaciones finales de estos eventos todavía no se han generado ni publicado en Melee:',
    cannot: (events) =>
      events === 1
        ? 'Al no haberse finalizado en el sistema, la clasificación no se puede ver.'
        : 'Al no haberse finalizado en el sistema, las clasificaciones no se pueden ver.',
    ask: (events) =>
      events === 1
        ? '¿Sería posible que el organizador entrase en Melee y generase la clasificación final?'
        : '¿Sería posible que el organizador entrase en Melee y generase las clasificaciones finales?',
    thanks: 'Muchas gracias por vuestro tiempo y por el trabajo que hacéis por el juego.',
    signoff: 'Un saludo,',
  },
  de: {
    subject: (events) =>
      events === 1 ? 'Endstand auf Melee' : `Endstand auf Melee für ${events} Veranstaltungen`,
    greeting: 'Guten Tag,',
    opener: (events) =>
      events === 1
        ? 'zunächst einmal vielen Dank, dass Sie diese Veranstaltung ausgerichtet haben.'
        : 'zunächst einmal vielen Dank, dass Sie diese Veranstaltungen ausgerichtet haben.',
    listIntro: (events) =>
      events === 1
        ? 'Mir ist aufgefallen, dass der Endstand dieser Veranstaltung auf Melee noch nicht erstellt oder veröffentlicht wurde:'
        : 'Mir ist aufgefallen, dass die Endstände dieser Veranstaltungen auf Melee noch nicht erstellt oder veröffentlicht wurden:',
    cannot: (events) =>
      events === 1
        ? 'Da er im System nicht abgeschlossen wurde, ist die Endtabelle nicht einsehbar.'
        : 'Da sie im System nicht abgeschlossen wurden, sind die Endtabellen nicht einsehbar.',
    ask: (events) =>
      events === 1
        ? 'Wäre es möglich, dass sich der Turnierorganisator bei Melee anmeldet und den Endstand erstellt?'
        : 'Wäre es möglich, dass sich der Turnierorganisator bei Melee anmeldet und die Endstände erstellt?',
    thanks: 'Vielen Dank für Ihre Zeit und für Ihre Arbeit für das Spiel.',
    signoff: 'Mit freundlichen Grüßen,',
  },
  pt: {
    subject: (events) =>
      events === 1
        ? 'Classificação final no Melee'
        : `Classificação final no Melee de ${events} eventos`,
    greeting: 'Olá,',
    opener: (events) =>
      events === 1
        ? 'antes de mais, obrigado por terem organizado este evento.'
        : 'antes de mais, obrigado por terem organizado estes eventos.',
    listIntro: (events) =>
      events === 1
        ? 'Reparei que a classificação final deste evento ainda não foi gerada nem publicada no Melee:'
        : 'Reparei que as classificações finais destes eventos ainda não foram geradas nem publicadas no Melee:',
    cannot: (events) =>
      events === 1
        ? 'Por não ter sido finalizada no sistema, a classificação não está visível.'
        : 'Por não terem sido finalizadas no sistema, as classificações não estão visíveis.',
    ask: (events) =>
      events === 1
        ? 'Seria possível o organizador entrar no Melee e gerar a classificação final?'
        : 'Seria possível o organizador entrar no Melee e gerar as classificações finais?',
    thanks: 'Muito obrigado pelo vosso tempo e pelo trabalho que fazem pelo jogo.',
    signoff: 'Com os melhores cumprimentos,',
  },
}

/** The second language a country's organizer gets, if any. */
export const localeFor = (country: string): MailLocale | null => COUNTRY_LOCALE[country] ?? null
