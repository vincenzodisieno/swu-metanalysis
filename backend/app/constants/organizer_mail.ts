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

export type MailCopy = {
  subject: (events: number) => string
  greeting: string
  /** Why a stranger is writing at all. */
  why: (site: string) => string
  listIntro: (events: number) => string
  ask: string
  signoff: string
}

/**
 * The message itself.
 *
 * Short on purpose, and it asks rather than tells: whoever reads it owes nobody
 * anything, and the standings are theirs to publish or not. It also says where
 * the request comes from and what the data is used for, because an unsolicited
 * message that explains neither is indistinguishable from spam.
 */
export const MAIL_COPY: Record<'en' | MailLocale, MailCopy> = {
  en: {
    subject: (events) =>
      events === 1
        ? 'Final standings missing for one event'
        : `Final standings missing for ${events} events`,
    greeting: 'Hello,',
    why: (site) =>
      `we collect Star Wars: Unlimited tournament results published on Melee and turn them into public metagame statistics at ${site}.`,
    listIntro: (events) =>
      events === 1
        ? 'One of the events you organised has no final standings published on Melee:'
        : 'These events you organised have no final standings published on Melee:',
    ask: 'If you are able to publish them, they will be picked up automatically within a day, and the players who attended will appear in the statistics. If the event was cancelled or never finished, please ignore this message.',
    signoff: 'Thank you for organising, and for your time.',
  },
  it: {
    subject: (events) =>
      events === 1
        ? 'Classifica finale mancante per un evento'
        : `Classifica finale mancante per ${events} eventi`,
    greeting: 'Salve,',
    why: (site) =>
      `raccogliamo i risultati dei tornei di Star Wars: Unlimited pubblicati su Melee e li trasformiamo in statistiche pubbliche sul metagame su ${site}.`,
    listIntro: (events) =>
      events === 1
        ? 'Uno degli eventi che avete organizzato non ha la classifica finale pubblicata su Melee:'
        : 'Questi eventi che avete organizzato non hanno la classifica finale pubblicata su Melee:',
    ask: "Se vi è possibile pubblicarla, verrà raccolta automaticamente entro un giorno e i giocatori presenti compariranno nelle statistiche. Se l'evento è stato annullato o non è mai stato concluso, ignorate pure questo messaggio.",
    signoff: 'Grazie per il lavoro di organizzazione e per il tempo dedicato.',
  },
  fr: {
    subject: (events) =>
      events === 1
        ? 'Classement final manquant pour un événement'
        : `Classement final manquant pour ${events} événements`,
    greeting: 'Bonjour,',
    why: (site) =>
      `nous collectons les résultats des tournois Star Wars: Unlimited publiés sur Melee et en tirons des statistiques publiques sur le métagame, sur ${site}.`,
    listIntro: (events) =>
      events === 1
        ? "L'un des événements que vous avez organisés n'a pas de classement final publié sur Melee :"
        : "Ces événements que vous avez organisés n'ont pas de classement final publié sur Melee :",
    ask: "Si vous pouvez le publier, il sera récupéré automatiquement sous un jour et les joueurs présents apparaîtront dans les statistiques. Si l'événement a été annulé ou n'est jamais allé à son terme, merci d'ignorer ce message.",
    signoff: "Merci pour votre travail d'organisation et pour votre temps.",
  },
  es: {
    subject: (events) =>
      events === 1
        ? 'Falta la clasificación final de un evento'
        : `Falta la clasificación final de ${events} eventos`,
    greeting: 'Hola:',
    why: (site) =>
      `recopilamos los resultados de los torneos de Star Wars: Unlimited publicados en Melee y los convertimos en estadísticas públicas del metajuego en ${site}.`,
    listIntro: (events) =>
      events === 1
        ? 'Uno de los eventos que habéis organizado no tiene la clasificación final publicada en Melee:'
        : 'Estos eventos que habéis organizado no tienen la clasificación final publicada en Melee:',
    ask: 'Si podéis publicarla, se recogerá automáticamente en un día y los jugadores asistentes aparecerán en las estadísticas. Si el evento se canceló o nunca llegó a terminarse, ignorad este mensaje.',
    signoff: 'Gracias por organizar y por vuestro tiempo.',
  },
  de: {
    subject: (events) =>
      events === 1
        ? 'Endstand fehlt für eine Veranstaltung'
        : `Endstand fehlt für ${events} Veranstaltungen`,
    greeting: 'Guten Tag,',
    why: (site) =>
      `wir sammeln die auf Melee veröffentlichten Turnierergebnisse zu Star Wars: Unlimited und erstellen daraus öffentliche Metagame-Statistiken auf ${site}.`,
    listIntro: (events) =>
      events === 1
        ? 'Für eine von Ihnen organisierte Veranstaltung ist auf Melee kein Endstand veröffentlicht:'
        : 'Für diese von Ihnen organisierten Veranstaltungen ist auf Melee kein Endstand veröffentlicht:',
    ask: 'Falls Sie ihn veröffentlichen können, wird er innerhalb eines Tages automatisch übernommen und die teilnehmenden Spieler erscheinen in den Statistiken. Wurde die Veranstaltung abgesagt oder nie beendet, ignorieren Sie diese Nachricht bitte.',
    signoff: 'Vielen Dank für Ihre Organisationsarbeit und Ihre Zeit.',
  },
  pt: {
    subject: (events) =>
      events === 1
        ? 'Falta a classificação final de um evento'
        : `Falta a classificação final de ${events} eventos`,
    greeting: 'Olá,',
    why: (site) =>
      `recolhemos os resultados dos torneios de Star Wars: Unlimited publicados no Melee e transformamo-los em estatísticas públicas do metagame em ${site}.`,
    listIntro: (events) =>
      events === 1
        ? 'Um dos eventos que organizaram não tem a classificação final publicada no Melee:'
        : 'Estes eventos que organizaram não têm a classificação final publicada no Melee:',
    ask: 'Se puderem publicá-la, será recolhida automaticamente no prazo de um dia e os jogadores presentes aparecerão nas estatísticas. Se o evento foi cancelado ou nunca chegou ao fim, ignorem esta mensagem.',
    signoff: 'Obrigado pelo trabalho de organização e pelo vosso tempo.',
  },
}

/** The second language a country's organizer gets, if any. */
export const localeFor = (country: string): MailLocale | null => COUNTRY_LOCALE[country] ?? null
