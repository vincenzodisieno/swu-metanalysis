# Changelog

Cosa cambia a ogni rilascio, scritto per chi usa il sito.

Il file è la sorgente della versione: la prima intestazione `## [x.y.z]` qui sotto
è la versione che il deploy pubblica, mostra agli utenti al primo accesso dopo
l'aggiornamento e annuncia su Discord. `CHANGELOG.en.md` ha le stesse versioni,
nella stessa struttura.

Numerazione [semver](https://semver.org/lang/it/): `x` per un cambio che
stravolge il modo di leggere i dati, `y` per una funzione nuova, `z` per una
correzione. Le intestazioni delle sezioni sono libere; quelle usate qui sono
Aggiunto, Cambiato, Corretto, Rimosso.

## [2.10.0] - 2027-01-01

### Cambiato

- **Chi cambia nome su melee resta lo stesso giocatore.** Finora un nome nuovo apriva una pagina nuova,
  con la storia divisa in due. Adesso tornei, statistiche, *Segui* e *Sono io* stanno insieme sotto il
  nome che melee mostra oggi, e i vecchi link portano alla pagina giusta. I tornei già in archivio si
  ricontrollano a poco a poco: nei prossimi giorni alcuni giocatori vedranno la propria storia
  allungarsi. Se due persone diverse sono finite sulla stessa pagina, scrivici: si può annullare.
- **Chi ha chiesto di non comparire resta nascosto anche se cambia nome.**

## [2.9.0] - 2026-12-30

### Cambiato

- **La lista consigliata guarda anche contro chi vince una carta.** Fra due carte quasi pari passa
  avanti quella che rende di più contro i mazzi più rilevanti, e conta ancora di più se sono mazzi da
  cui il tuo perde. Lo stesso vale per i cambi proposti in *Controlla una lista*. Molte liste restano
  uguali: contro un solo mazzo i game sono pochi, e ci fidiamo solo di quello che non sembra fortuna.

### Aggiunto

- **La pagina Instagram.** In fondo a ogni pagina, accanto a Discord, c'è il link a **@starflashswu**:
  ogni giorno i vincitori, le liste e le curiosità dei tornei.

### Corretto

- **La percentuale attesa di uno scontro torna a dire qualcosa nei set appena usciti.** Era quasi
  uguale per tutti gli avversari: un 19-37 si leggeva come uno scontro favorevole. Ora segue i
  risultati, come succedeva già nei set con più tornei. Cambiano anche *Vittorie sul meta %* e
  *Prepara un torneo*, che partono da lì.

## [2.8.1] - 2026-12-29

### Corretto

- **Un bye non è più scritto come un pareggio.** Nei turni di un torneo chi non aveva un avversario
  compariva con 0-0 e *Pareggio*: ora è segnato come chi ha vinto, senza punteggio. Sparisce lo 0-0
  anche dal percorso di un mazzo. I conti erano già giusti, era sbagliato quello che si leggeva.

## [2.8.0] - 2026-12-29

### Cambiato

- **La rilevanza ovunque.** Ogni pagina dice ora quanto si gioca un mazzo adesso, non quanto si è
  giocato da quando è uscito il set: scontri, confronti, scheda di un mazzo, preparazione, bot di
  Discord. La *Meta %* resta fra le colonne della classifica, spenta all'inizio.
- **Le percentuali di vittorie sono sui game**, che dicono più dei match: un 2-0 e un 2-1 non sono
  lo stesso scontro. I risultati di un torneo restano in match, perché sono quelli a dare i punti.
  Vedrai numeri un po' diversi da ieri. La percentuale sui match c'è ancora, dove serve.
- **Match e game, come su melee.** Il match è lo scontro intero, il game è la singola partita dentro
  al match. Prima il sito diceva *partita*, e si poteva capire l'uno o l'altro.
- **Pareggiare non abbassa più la percentuale di nessuno.** Un 1-1 conta un game vinto e uno perso, e
  la regola è la stessa in tutto il sito.
- **I pareggi intenzionali non contano nelle statistiche.** Quando due giocatori si accordano prima di
  cominciare, melee scrive tre game pareggiati: prima abbassavano le percentuali e facevano sembrare
  giocati dei match mai cominciati. Restano nel risultato del torneo, dove danno il loro punto.
- **La scheda *Meta* di un torneo si confronta con quello che si giocava in quelle settimane**, e
  segnala solo i mazzi che il caso non spiega. Prima in una sala da dodici un mazzo portato da una
  persona poteva comparire fra i *meno portati* con uno scarto di zero.
- **Per prestare una carta scrivi l'email dell'altra persona**, oppure solo un nome. Prima si
  sceglieva da un elenco con i nomi di tutti gli iscritti, che non c'è più. Chi hai già scritto una
  volta te lo suggerisce il sito.
- **I post su Instagram e Discord si ripetono meno**: due vicini non hanno lo stesso leader in
  copertina, né lo stesso argomento, né lo stesso disegno.

### Aggiunto

- **Se un prestito non è tuo, lo togli dalla tua pagina** con *Non è un mio prestito*.

### Corretto

- **Il sito non si blocca più quando lo aprono in molti nello stesso momento.** Con una trentina di
  pagine aperte nello stesso istante poteva non rispondere a nessuno per un paio di minuti.
- **Quando il sito non può fare quello che chiedi, ora dice perché** anche dove prima invitava
  soltanto a riprovare.
- Una pagina aperta subito dopo un aggiornamento non usa più dati salvati dalla versione precedente.
- **Registrandosi non si scopre più chi ha già un account.** La pagina risponde sempre allo stesso
  modo, e se l'indirizzo c'è già lo dice la mail, con il modo per rientrare.
- Il sito lasciava nel browser un cookie che non serviva a niente e che la pagina *Privacy* non
  nominava: non c'è più.

## [2.7.0] - 2026-12-28

### Aggiunto

- **Scegli tu la valuta e il mercato dei prezzi.** Accanto alla lingua, e di fianco ai prezzi, trovi
  il comando *Prezzi*: sedici valute, e i prezzi di **Cardmarket**, il mercato europeo, oppure di
  **TCGplayer**, quello americano. Vale per tutto il sito: carte, costo delle liste, collezione e
  desideri. L'ha chiesto un lettore.
- **La scheda di una carta mostra i due mercati insieme**, e per Cardmarket anche la tendenza e la
  media di 30 giorni.

### Cambiato

- **In Europa i prezzi ora sono quelli di Cardmarket**, nella valuta del tuo paese; altrove quelli di
  TCGplayer. Prima erano americani per tutti, e una carta salita solo negli Stati Uniti sembrava cara
  anche qui. Il grafico di Cardmarket comincia da oggi e si riempie un giorno alla volta.
- **I post su Instagram e Discord dicono i prezzi di Cardmarket**, in euro.

## [2.6.3] - 2026-12-28

### Corretto

- **Controlla una lista, dal telefono, mostra subito i pulsanti.** Il riquadro dove si incolla
  riempiva lo schermo e nascondeva sia *Controlla* sia *Prova con la lista di un vincitore*: ora è
  più corto e si vedono senza scorrere.
- **Se una lista non si riesce a leggere, la pagina lo dice.** Prima invitava a riprovare, che non
  serviva a niente. Lo stesso vale per il file di Karabast in *Prepara un torneo*.

## [2.6.2] - 2026-12-28

### Cambiato

- **Ogni mazzo mostra due colori, non uno.** La riga sotto il volto ora è del colore del leader e il
  pallino resta quello della base: prima erano tutti e due della base, e con tante basi blu i mazzi
  sembravano tutti uguali. Vale ovunque, anche per le barre della classifica, le linee nel tempo, la
  mappa del meta e le immagini da condividere. L'idea è di chi il sito lo usa.

## [2.6.1] - 2026-12-28

### Corretto

- **Controlla una lista dice quali pilastri ti mancano**, non solo quanti: sotto i numeri trovi il
  nome di ogni carta, quante liste dell'archetipo la giocano e in quante copie di solito. Ce l'ha
  fatto notare chi il sito lo usa: continuate a scriverci.

## [2.6.0] - 2026-12-28

### Aggiunto

- **Il tuo 2026.** Cerca il tuo nome e trovi i tornei, le vittorie, il mazzo e il miglior risultato
  del tuo anno, in un'immagine pronta da condividere. Non serve un account, e c'è solo quello che è
  andato bene. Ci si arriva dalla Panoramica, dalla pagina di ogni giocatore o da `/2026`.
- **Il progetto**: cos'è Starflash, chi lo fa, da dove vengono i dati e perché si chiama così.
- **Privacy**: cosa viene conservato, perché e per quanto tempo. Un giocatore che non vuole comparire
  può chiedere di togliere il suo nome, e resta tolto anche nei tornei successivi. Le due pagine sono
  in fondo a ogni altra.

### Cambiato

- **Starflash ha un indirizzo suo: starflash.app.** I link che hai salvato o condiviso continuano a
  funzionare e portano lì da soli. L'accesso va rifatto una volta, perché per il browser è un sito
  nuovo; collezione, liste e tutto il resto sono al loro posto.
- L'elenco dei giocatori e il resoconto della settimana si aprono molto più in fretta.

## [2.5.0] - 2026-12-27

### Cambiato

- **La Rilevanza guarda quello che si gioca adesso.** Le liste dell'ultima settimana contano per
  intero, quelle della settimana prima la metà, e così via. Un mazzo portato da tutti all'uscita del
  set e poi abbandonato scende, uno in crescita sale: la classifica dice contro chi prepararsi al
  prossimo torneo. La *Meta %* resta la quota di tutto il periodo, per confrontare le due.
- Seguono la stessa regola la pagina iniziale, la mappa del meta, *Prepara un torneo* e gli avversari
  mostrati da *Controlla una lista*.

### Aggiunto

- **Una freccia accanto ai mazzi che crescono o calano**, solo quando la differenza è troppo grande
  per essere un caso.

## [2.4.0] - 2026-12-27

### Aggiunto

- **Missioni: il sito ti mostra una cosa alla volta.** Ogni tanto, in un angolo dello schermo,
  compare qualcosa che non hai ancora provato, scelto da quello che usi: preparare un torneo con il
  mazzo che apri più spesso, controllare la tua lista, seguire un mazzo. Ti porta sulla pagina
  giusta con due o tre passi da seguire, oppure la salti e non torna. Quello che sai già fare non ti
  viene proposto.
- In *Missioni*, nel menu, le trovi tutte e puoi dire al sito di non proportele più. Cosa hai usato
  lo ricorda solo il tuo browser.

### Corretto

- Dalla scheda di un giocatore, premendo un suo avversario restavano sullo schermo i dati di prima.

## [2.3.2] - 2026-12-27

### Cambiato

- **La lista consigliata ti fa scegliere da quali liste nascere**: tutte, solo le Top 8 o solo i
  vincitori. La scelta c'era già, ma soltanto sopra le tabelle delle carte.

### Corretto

- **I filtri sotto "Altri filtri" non facevano nulla.** Paese, tipo di torneo, livello,
  piazzamento, *Contiene la carta* e tutti gli altri di quel pannello ignoravano la scelta, su ogni
  pagina. Ora la applicano.
- **La griglia dei matchup non finiva mai di caricare** quando ci si arrivava da un'altra pagina o
  si cambiava un filtro: chiedeva gli stessi numeri di continuo. Ora li chiede una volta, resta
  sullo schermo mentre arrivano quelli nuovi, e senza un set scelto risponde in un terzo del tempo.
- Passando sopra un filtro attivo si illuminava solo metà del suo bordo.
- Sul telefono gli avvisi comparivano sopra la barra in basso e non si leggevano. Ora stanno appena
  più su.

## [2.3.1] - 2026-12-26

### Cambiato

- **Il server Discord è stato rifatto in inglese**, con meno canali e uno, `italiano`, per chi
  preferisce la nostra lingua. Anche il resoconto del lunedì esce in inglese.

## [2.3.0] - 2026-12-26

### Cambiato

- **metanalysis ora si chiama Starflash**, con un logo nuovo. È lo stesso sito: account, liste e
  collezione restano dove sono.
- **Il nuovo indirizzo è starflash.vincenzodisieno.org.** Quello vecchio porta lì, quindi i link
  già salvati o condivisi funzionano ancora. La prima volta dovrai rifare l'accesso.

## [2.2.0] - 2026-12-26

### Aggiunto

- **Segnalazioni e idee.** Una pagina dove dire cosa non funziona e cosa manca, senza
  bisogno di un account, con un link in fondo a ogni pagina che ricorda da dove arrivi. Le
  richieste raccolte sono pubbliche con il loro stato, e con un account si può dire
  «interessa anche a me».
- **Segui mazzi e giocatori, e di' quale giocatore sei.** La panoramica si apre con *Per
  te*: i tuoi ultimi risultati e quello che è cambiato per chi segui. Lo vedi solo tu.
- **Il riassunto del lunedì.** Una mail a settimana con i tuoi risultati, quelli di chi
  segui e i mazzi più giocati del weekend. Parte solo se la chiedi, e si spegne con un link.
- **La classifica della stagione** nella pagina di ogni organizzatore: chi ha preso più
  punti nei suoi tornei, set per set. Il link si può mandare al gruppo del negozio.
- **Manda a un amico la lista che hai controllato.** *Copia il link* apre lo stesso risultato a
  chi lo riceve, senza account.
- **I comandi per Discord.** `/meta`, `/mazzo` e `/matchup` rispondono nei server che hanno
  aggiunto il bot. Il link per aggiungerlo comparirà in fondo alle pagine quando sarà attivo.

### Cambiato

- La pagina di registrazione dice a cosa serve un account e cosa si può fare senza.
- Le mail dell'account (conferma, password, invito) arrivano nella lingua in cui stavi
  usando il sito.
- I link di una lista e di un organizzatore mostrano un'anteprima nelle chat.

## [2.1.0] - 2026-12-26

### Aggiunto

- **Quante copie giocare.** Nelle carte di un mazzo ci sono le vittorie delle liste con
  0, 1, 2 e 3 copie, ognuna con il numero di liste, colorate rispetto al rendimento del
  mazzo.
- **Il prossimo set.** Il catalogo legge la nuova versione del sito ufficiale e contiene
  già le prime carte svelate di *Legacy of Skywalker*.

### Cambiato

- **Scontri: prima quello che è successo davvero.** La griglia si apre sulle percentuali
  registrate e non sull'attesa, che faceva sembrare quasi pari gli scontri persi in pochi
  match. L'attesa resta a un tocco.
- **La griglia riempie lo schermo**: si apre su tutti i mazzi e non sui primi quindici.
- Gli avversari di un mazzo e quelli della lista controllata mostrano la percentuale
  registrata, con l'attesa accanto.
- **Le pagine si aprono subito** anche dopo un aggiornamento dei dati, quando la prima
  visita aspettava qualche secondo.

### Corretto

- Carte e notizie si aggiornano di nuovo: erano ferme da metà dicembre, da quando il sito
  ufficiale ha cambiato struttura.
- Salvare una propria lista o una copia in collezione non svuota più i dati già pronti per
  tutti.

### Rimosso

- La pagina interna dei piani a pagamento: il sito è gratuito.

## [2.0.0] - 2026-12-25

Il sito è stato ridisegnato da capo, pagina per pagina: prima la risposta, poi i
numeri da cui viene, e tutto leggibile anche dal telefono.

### Aggiunto

- **Esplora i dati.** La pagina per le domande che nessun'altra fa: si sceglie cosa
  mettere sulle righe e sulle colonne (mazzo, leader, base, carta, avversario,
  giocatore, settimana, paese, organizzatore, dimensione del torneo e altro) e quale
  misura leggere. Ci sono otto domande già pronte, il grafico nel tempo e il CSV.
- **Controlla una lista: un giudizio vero.** Incollando la lista si legge quanto
  quel mazzo vince contro il campo, quanti pilastri hai, come sono andate le liste
  quasi uguali alla tua, contro chi parti favorito e quali carte mettere e togliere,
  ognuna con il motivo. Si può controllare anche una lista già pubblicata, con un
  tocco.
- **Panoramica: il formato in sei frasi.** Il più giocato, il più forte, chi lo
  batte, la scoperta, la trappola, chi sta crescendo. Compaiono solo quando i dati
  bastano per dirle. Accanto, la **mappa del meta**: in alto i più giocati, a destra
  chi vince.
- **Cerca dappertutto.** Mazzi, carte, giocatori, tornei e pagine da una casella
  sola, anche con Ctrl K.
- **Prepara un torneo: la giornata.** Per il tuo mazzo si legge quante volte
  finirebbe con un certo record, in base ai turni. Dal calendario, *Prepara* apre la
  pagina già impostata per quell'evento.
- **Confronta periodi**: i confronti più utili sono già pronti, e da *Dove si gioca*
  si confronta un paese con il resto del mondo.
- **Decklist con più carte insieme**: si trovano le liste che le giocano tutte.
- **Giocatori**: i filtri per formato, set e periodo valgono anche nella scheda.

### Cambiato

- **I filtri restano sempre in vista**, con quanti mazzi e tornei contengono, su
  ogni pagina. Il periodo si sceglie fra scorciatoie, cambiamenti del formato o date.
- **Il menu è diviso per quello che vuoi fare**: il meta, preparati, l'archivio.
  Da telefono c'è una barra in basso con le pagine più usate.
- **Scontri: il colore segue l'attesa.** Le caselle con due match non sono più le più
  accese: il colore dice quanto lo scontro è netto *e* provato. Le percentuali
  registrate restano a un tocco.
- **Andamento**: un grafico solo per i mazzi che scegli e, sotto, tutti gli altri con
  la loro linea, da ordinare per crescita.
- **La scheda di un mazzo ha cinque viste**: panoramica, carte, lista consigliata,
  scontri, liste e piloti.
- **La pagina di un torneo ha cinque viste**, ognuna con il suo indirizzo: anche il
  singolo turno si può mandare a qualcuno.
- **I numeri seguono la lingua**: in italiano la virgola per i decimali e il punto
  per le migliaia.
- **Le spiegazioni sono dietro il punto interrogativo** accanto ai titoli, invece che
  in mezzo alla pagina.
- **Le novità di una versione non coprono più la pagina**: una riga in fondo allo
  schermo, da aprire quando vuoi.
- **Pagine più leggere**: arrivano compresse, e l'andamento di tutto l'archivio pesa
  un decimo di prima.
- **Il sito conta le visite** e gli errori, senza cookie e senza sapere chi sei:
  serve a capire cosa migliorare. La guida dice cosa viene scritto.

### Corretto

- **Decklist**: il filtro sul piazzamento non toglieva niente.
- **Calendario**: con *Premier* scelto nei filtri risultava vuoto.
- **Carte con lo stesso nome**: cercando le liste con una carta entravano anche quelle
  con un'altra carta omonima.
- **Lingua**: alla prima visita le notizie arrivavano in inglese, la pagina di accesso
  si apriva in inglese anche venendo dal sito italiano, e i calendari per le date
  seguivano la lingua del browser.
- **Accesso**: i tentativi di accesso sbagliati di una persona potevano bloccare
  anche le altre per qualche minuto.
- **Aggiornamenti del sito**: quando i dati non rispondevano per un momento, chi era già
  stato sul sito trovava una pagina di errore ovunque.

### Rimosso

- **La striscia sul weekend in corso** e i riquadri doppi della vecchia home: quello
  che dicevano è nelle frasi, in *Chi ha vinto nel weekend* e nella pagina
  *Settimana*.

## [1.30.2] - 2026-12-11

### Cambiato

- **Pagine più veloci.** Le statistiche (la classifica dei mazzi, i matchup, la
  preparazione di un torneo e le altre) venivano ricalcolate da capo a ogni
  visita, e le più pesanti richiedevano decine di secondi. Ora il risultato di
  un calcolo viene riusato da tutti finché i dati non cambiano: una pagina che
  qualcun altro ha già aperto arriva subito. Quando finisce un import o qualcuno
  salva una modifica, i numeri si aggiornano subito; la prima visita dopo un
  aggiornamento richiede il tempo di prima.

## [1.30.1] - 2026-12-11

### Corretto

- **Pagine che a volte non si caricavano.** Quando più statistiche venivano
  calcolate nello stesso momento, per esempio aprendo la classifica dei mazzi
  mentre altri la stavano consultando, alcune richieste fallivano e parte della
  pagina non arrivava. Succedeva con qualsiasi formato.

## [1.30.0] - 2026-12-08

### Aggiunto

- **Prepara un torneo: le tue partite su Karabast.** In fondo alla pagina si
  carica l'export delle partite di un tuo mazzo su Karabast (il CSV degli
  avversari, dalla pagina del mazzo) e si ottiene un report: quante partite hai
  vinto rispetto a un mazzo medio contro gli stessi avversari, con il margine e
  quanto è sicuro; quali mazzi del campo hai incontrato troppo poco; e, per ogni
  avversario, se sei avanti o indietro. Scegliendo il tuo mazzo nel pannello sopra
  si vedono anche i suoi numeri nei tornei. Il file non viene salvato.

### Cambiato

- **Prepara un torneo: avviso sul paese nei filtri.** Con un paese nella barra
  dei filtri anche i matchup vengono solo dai suoi tornei, che sono pochi: un
  mazzo con una dozzina di partite poteva finire primo. Ora sotto la casella
  *Campo di un paese* compare un avviso, con il pulsante *Usa i matchup di tutto
  il mondo* che sposta il paese dalla barra alla casella.
- La guida spiega perché, in un meta vario, la classifica contro il campo somiglia
  molto a quella delle Vittorie %, e quando invece cambia.

## [1.29.0] - 2026-12-08

### Aggiunto

- **Prepara un torneo: il campo di un paese.** Nella nuova casella *Campo di un
  paese* si sceglie un paese, e le quote del campo si leggono soltanto dai suoi
  tornei; matchup e percentuali di vittoria restano invece quelli di tutto
  l'ambito. È la risposta a «cosa porto questo weekend in Italia»: il campo è
  quello che si gioca in Italia, ma ogni matchup è letto sulle partite di tutto il
  mondo, e un mazzo che in Italia non porta nessuno resta fra i candidati con il
  suo record. Sotto la casella si legge da quante iscrizioni viene il campo, per
  sapere quanto fidarsi delle quote. Per i matchup mondiali, nella barra dei
  filtri non va scelto nessun paese.

## [1.28.1] - 2026-12-05

### Corretto

- **Il Taglio mostra il numero per cui si ordina.** Ordinando la colonna i mazzi
  andavano in fila per quanto superavano il proprio atteso, ma in grande c'era la
  percentuale, e la colonna sembrava in disordine. Ora in grande c'è **quante
  volte l'atteso** il mazzo passa il taglio: 1× è quanto un mazzo qualsiasi negli
  stessi tornei, 1,5× una volta e mezza. Sotto restano la percentuale con il suo
  atteso, la grezza e le iscrizioni, e la colonna si chiama semplicemente
  **Taglio**.
- Lo stesso numero compare nella pagina dell'**archetipo**, nella colonna dei
  **giocatori**, in *Passa il taglio* nella pagina della **carta** e nel grafico
  di **Meta nel tempo**, che ha una riga di riferimento a 1× come quella al 50%
  delle vittorie.
- **Meta nel tempo**: la variazione del numero di mazzi compariva come una
  percentuale.

## [1.28.0] - 2026-12-05

### Cambiato

- **Il Top 8 % diventa Taglio %.** Arrivare fra i primi otto riesce a metà della
  sala in un torneo da 16 persone e a uno su cento in uno da 800, quindi la
  vecchia colonna metteva insieme cose che non si possono confrontare. Ora conta
  quante iscrizioni passano il **primo taglio vero** del loro torneo: la top cut,
  che sia una top 4, una top 8 o una top 16, e il **day 2** nei tornei di due
  giorni. Sotto il numero c'è l'**atteso**, cioè quanto spesso passerebbe il
  taglio un mazzo qualsiasi negli stessi tornei, ed è contro quello che si legge:
  un 20% con un atteso del 13% è ottimo. Ordinando la colonna va in cima chi
  supera di più il proprio atteso.
- Lo stesso vale per la colonna dei **giocatori**, per *Passa il taglio* nella
  pagina della **carta** e per il grafico di **Meta nel tempo**, dove passando su
  un punto si legge l'atteso di quella settimana. Il palmarès dei piloti resta
  fatto di Top 8 e titoli.

### Corretto

- **Meta nel tempo**: passando su un punto del grafico del taglio o del numero di
  mazzi compariva la percentuale di vittorie invece del valore di quel grafico.

## [1.27.2] - 2026-12-02

### Corretto

- **La home condivisa ha la sua immagine.** Incollando l'indirizzo del sito su
  LinkedIn, Discord o in una chat compariva solo il testo: ora compare anche la
  scheda del sito, come già succedeva per tornei, liste, giocatori e archetipi.

## [1.27.1] - 2026-11-26

### Corretto

- **Icons taglia Homeworlds dal 27 novembre, non dal 20.** Le carte di Icons
  2027 Edition si possono usare nei tornei dal 27 novembre, una settimana dopo
  l'uscita nei negozi: i tornei del weekend in mezzo si giocavano ancora senza.
  Il periodo *da Icons in poi* ora parte dal 27, e quei tornei tornano nel tratto
  che segue le sospensioni del 10 novembre.

## [1.27.0] - 2026-11-24

### Aggiunto

- **Homeworlds prima e dopo Icons.** L'uscita di Icons 2027 Edition, il 20
  novembre, taglia Homeworlds come fa un ban, e nel filtro *Periodo* ogni
  cambiamento intermedio offre anche *da qui a oggi, e tutto quello che è venuto
  dopo*. Così si legge Homeworlds intero con Icons compreso, solo dalle
  sospensioni del 10 novembre in poi, o solo da Icons in poi. Nel registro dei
  ban l'uscita compare come *Uscita*.
- **La sospensione di Data Vault in Eternal**, dal 24 novembre, è nel registro
  dei ban e taglia i periodi Eternal.
- **Il gift box 2026 nel catalogo.** Le tre carte promo di Icons (Moff Gideon,
  General Veers, Chewbacca) non sono ancora nel database ufficiale: il catalogo
  le prende da swudb e le aggancia alle carte di Icons che ristampano.

## [1.26.0] - 2026-11-20

### Aggiunto

- **Quanto è sicuro ogni numero di vittorie.** Sotto le Vittorie sul meta c'è
  ora l'intervallo in cui la percentuale cade con il 95% di probabilità, e il
  colore dice la sua fascia: verde se il mazzo batte il campo oltre ogni dubbio
  ragionevole, rosso se ci perde, normale se il 50% è ancora dentro l'intervallo,
  grigio se i match sono troppo pochi. Prima il verde partiva da un 52% fisso,
  che su un set appena uscito era rumore. Sulla pagina del mazzo la fascia è
  scritta per esteso, e intervallo e fascia sono anche nel CSV.

- **Chi gioca meglio un mazzo.** La pagina di ogni archetipo elenca i piloti
  con più titoli e Top 8 su quel mazzo, con il loro record, e il palmarès
  dell'archetipo: quanti Top 8, quanti titoli e quanti Top 8 sono diventati un
  titolo. Contano i tornei conclusi da 16 giocatori in su.

- **Le liste con una carta, e il loro record.** In Decklist si filtrano le liste
  che contengono una carta, o che non la contengono, e sopra la tabella c'è il
  record di tutte le liste filtrate. È il modo di vedere le liste vere dietro lo
  scarto di una carta.

- **Le carte firma di un mazzo.** Sulla pagina dell'archetipo le carte del main
  che il mazzo gioca molto più di tutti gli altri mazzi con gli stessi aspetti
  del leader portano l'etichetta *Firma*: dicono cosa rende quel mazzo diverso
  dai suoi colori, che la sola diffusione non dice. Il rapporto è anche nel CSV.

- **Gioca su Karabast.** Dalla lista automatica, da una lista importata o dalla
  pagina di una lista vera, un pulsante copia la lista e apre Karabast: basta
  aggiungere un mazzo e incollarla.

- **Quota × vittorie.** Nella pagina Meta una terza vista mette ogni mazzo in un
  grafico: quanto è giocato in verticale, quanto vince contro il meta in
  orizzontale, con il suo intervallo e la linea del 50%. Cosa incontrerai e cosa
  vince, insieme ma senza fonderli in un numero.

### Corretto

- **Più liste lette da melee.** In alcuni eventi melee pubblica la lista solo
  nel dettaglio del giocatore, quello che si apre passando il mouse, e non nella
  classifica: su un evento di novembre le liste visibili erano 2 su 24. L'import
  ora le legge anche da lì. Gli eventi già importati si aggiornano al prossimo
  import che li rilegge.

## [1.25.0] - 2026-11-19

### Aggiunto

- **Prepara un torneo.** Una pagina nuova, dal pulsante sulla pagina Meta: si
  sceglie il campo che ci si aspetta — partendo dal meta dell'ambito, si cambiano
  le quote, si tolgono i mazzi che non si pensa di trovare e si aggiungono quelli
  che sì — e la pagina dice quali mazzi rendono di più contro quel campo, e di
  quanto il campo li favorisce o li penalizza rispetto al solito. Scegliendo il
  proprio mazzo si vede ogni matchup con il suo peso nel campo, e da ognuno si
  apre la pagina del mazzo con le carte che rendono di più contro
  quell'avversario. Campo e mazzo restano nell'indirizzo, quindi una
  preparazione si manda a un compagno di squadra.

## [1.24.0] - 2026-11-16

### Cambiato

- **La classifica torna in ordine di rilevanza.** L'impatto introdotto con la
  1.23.0 mescolava due domande in un numero solo: un mazzo giocato ovunque che
  vince il 49% finiva in fondo, e uno che vince ma è giocato poco non compariva.
  Ora le due domande restano separate. **Rilevanza %**, accanto al nome, dice
  cosa si incontrerà ed è l'ordine predefinito. Per vedere chi vince si ordina
  per **Vittorie sul meta %**, guardando i match accanto. La colonna Impatto non
  c'è più, nemmeno nel CSV.

## [1.23.0] - 2026-11-16

### Cambiato

- **La classifica è ordinata per impatto.** Con la rilevanza conta quasi solo
  quanto un mazzo è giocato: le percentuali di vittoria stanno tutte vicine al
  50%, e un mazzo che perde ma è ovunque restava in alto. La nuova colonna
  **Impatto** è la quota di meta per i punti di vittorie sul meta sopra il 50%:
  un mazzo in pari vale zero per quanto sia giocato, uno che perde va sotto zero
  e finisce in fondo. Rilevanza e vittorie sul meta restano come colonne. Anche
  *Meta nel tempo*, la matrice degli scontri e i mazzi migliori in home seguono
  il nuovo ordine.

### Corretto

- **La lista automatica rispetta le basi che cambiano il numero di carte.** Con
  Data Vault il main ha 60 carte, con Thermal Oscillator 45; prima erano sempre
  50. Lo stesso vale per il controllo di una lista importata, che segnalava come
  troppo corto un main da 45 e accettava un Data Vault da 50.

## [1.22.0] - 2026-11-16

### Cambiato

- **La classifica è ordinata per rilevanza, non più per punteggio.** La colonna
  *Totale*, il punteggio da 0 a 100 con pesi decisi a mano, non c'è più. Al suo
  posto **Rilevanza %**: la quota di meta di un mazzo moltiplicata per le sue
  vittorie, in percentuale sul totale del campo. Somma a cento come la quota e si
  legge contro di lei: sopra vuol dire un mazzo che vince più della media, sotto
  uno che vince meno. Anche *Meta nel tempo*, la matrice degli scontri e i mazzi
  migliori in home seguono questo ordine.

### Aggiunto

- **Vittorie sul meta %**, nella classifica e sulla pagina di ogni mazzo: la
  percentuale di vittorie contro il campo pesato per rilevanza, invece che contro
  gli avversari incontrati per caso. Si confronta con le Vittorie % dello stesso
  mazzo: più alta vuol dire che batte proprio i mazzi che contano, più bassa che
  il suo record è fatto contro avversari poco giocati. I matchup con pochi match
  sono smussati; sotto c'è la versione grezza. Ci sono anche nel CSV.

## [1.21.0] - 2026-11-15

### Aggiunto

- **Il record nella classifica di un torneo.** Accanto a ogni giocatore ci sono
  i match vinti, persi e pareggiati nell'evento, taglio finale compreso; un bye
  conta come vittoria. C'è anche nel CSV della classifica.

### Corretto

- **La domenica mattina i tornei del sabato sono completi.** Quelli finiti
  dopo l'ultimo import della sera, in pratica tutte le Americhe, restavano *In
  corso*, senza vincitore e con la classifica di metà giornata, fino al lunedì o
  a un import lanciato a mano. L'import del mattino legge due giorni di fila, e
  quando il primo non aveva eventi il secondo veniva letto prima che la ricerca
  fosse finita, e risultava vuoto. Lo stesso succedeva al recupero del lunedì,
  che rilegge la settimana per le liste caricate in ritardo: ogni giorno con
  eventi che seguiva uno senza veniva saltato.
- **Il bilancio sulla pagina di una lista conta il bye come vittoria**, come
  dice la guida e come lo conta il torneo. Prima la maggior parte dei bye
  risultava un pareggio.

## [1.20.2] - 2026-11-14

### Corretto

- **Il catalogo carte torna ad aggiornarsi ogni notte.** Dal 7 novembre
  l'aggiornamento notturno si fermava prima di leggere qualsiasi set, quindi
  carte, stampe e traduzioni pubblicate da allora non comparivano. Il blocco
  veniva dalle promo Weekly Play di A Lawless Time, che l'aggiornamento
  scambiava per un doppione e cancellava ogni notte per poi ricrearle: una volta
  finite in una collezione non si potevano più cancellare, e tutto
  l'aggiornamento si fermava lì. Ora sono un set come gli altri Weekly Play, e
  il loro storico prezzi, le traduzioni e le voci in lista dei desideri non
  ripartono più da zero ogni mattina.

## [1.20.1] - 2026-11-09

### Cambiato

- **Sospensioni di novembre 2026.** Chimaera, Koska Reeves, Neel e Aggressive
  Negotiations sono sospese in Premier. L'annuncio è di domenica 9 novembre e
  vale da subito: qui contano dal 10, perché gli eventi di quella domenica si
  erano già giocati con le carte vecchie. In *Ban e rotazioni* c'è l'annuncio, e
  il filtro *Periodo* apre un periodo nuovo dal primo evento del 10 in poi.

## [1.20.0] - 2026-11-07

### Aggiunto

- **Obiettivi nella lista dei desideri.** Un obiettivo è una regola, come «3
  copie di ogni carta di Legends of the Force»: si sceglie il set (o tutte le
  espansioni), quante copie e cosa conta come copia. Può contare qualsiasi
  stampa, anche promo e ristampe, oppure solo le stampe del set, oppure ogni
  versione o stampa a sé. Mostra solo le carte che ti mancano e si aggiorna da
  solo quando le aggiungi alla collezione. Dal catalogo, *Crea un obiettivo per
  questo set* lo apre già impostato.

### Cambiato

- **La lista dei desideri mostra solo quello che manca.** Le carte singole
  complete spariscono, e il numero accanto a ogni carta è quante copie cerchi
  ancora, non quante ne vuoi in tutto.
- **Le liste dei desideri ripartono da zero.** Quelle salvate finora e i loro
  link condivisi sono stati cancellati: erano piene di carte che si avevano già.

### Rimosso

- **Aggiungi ai desideri dal catalogo**, sostituito dagli obiettivi.

### Corretto

- **Tornei in corso.** Un evento importato mentre si gioca mostrava come
  vincitore chi era primo dopo l'ultimo round chiuso. Ora finché su melee resta
  un round aperto il torneo è *In corso*: niente vincitore, classifica marcata
  come provvisoria, e i suoi piazzamenti restano fuori da conversioni, Top 8,
  vittorie di torneo e filtro per piazzamento finché non finisce.

## [1.19.0] - 2026-11-07

### Aggiunto

- **Filtro per livello minimo.** «Planetary Qualifier e superiori» tiene i PQ, i
  Sector Qualifier, i Regional e i Galactic e toglie gli eventi più piccoli. Vale
  per meta, scontri, tornei e giocatori; l'ordine dei livelli si cambia in
  *Sistema*.
- **Desideri per versione.** Un desiderio può essere la carta in qualsiasi
  versione o una stampa precisa, come la Hyperspace Foil: le copie normali non
  la completano.
- **Desideri dal catalogo.** Un clic aggiunge tutte le carte della vista, in
  quattro modi: fino a 3 copie per giocare, una per carta, una per ogni versione
  (Prestige e Showcase comprese) o una per ogni stampa, foil e hyperspace
  comprese. Conta quello che hai già e ti dice quante copie mancano.
- **Vai a una parte del set.** Di fianco alla griglia del catalogo, o in alto da
  telefono: leader, basi, ogni aspetto, Showcase, Prestige e premi, a un tocco.
- **Cerca un mazzo nella classifica.** Scrivendo un leader o una base restano
  solo i mazzi che corrispondono, ciascuno con la sua posizione.

### Cambiato

- **Il + dei desideri parte da quante copie hai.** Con due copie, il primo +
  chiede la terza invece di dire che il desiderio è già completo; c'è anche
  *Completa a 3*.
- **Il sideboard della lista automatica guarda i risultati.** Dopo le carte che
  tiene quasi ogni lista, i posti vanno a quelle con cui le liste vincono di più,
  non a quelle tenute solo per abitudine.
- **La lista automatica parte chiusa.** Nella pagina di un archetipo le tabelle
  delle carte tornano in cima; la lista si apre toccando il titolo, e se la lasci
  aperta resta aperta anche sugli altri archetipi.

### Corretto

- **Il confronto di una lista con il suo archetipo** usa le altre liste dello
  stesso set e formato, senza la lista stessa. Prima prendeva tutte le liste di
  sempre e contava anche lei, così una carta giocata solo da quella lista
  risultava «nel 3% delle liste».

## [1.18.0] - 2026-11-06

### Aggiunto

- **Una lista pronta per ogni archetipo.** Nella pagina di un archetipo c'è una
  lista costruita dai suoi risultati: le carte che giocano quasi tutti, più quelle
  con cui le liste hanno vinto di più rispetto a chi non le gioca. Conta di più
  una carta che ha reso su tante partite di una che ha fatto bene una volta, così
  la lista segue l'uso vero e non un weekend fortunato. Si copia in un clic nel
  formato di swudb, o come testo, e il riquadro si chiude per chi non lo vuole.
- **Quanto di una lista hai già.** Sotto la lista automatica e sotto ogni lista
  importata: la percentuale che possiedi, le carte che mancano, quanto costa
  completarla e quali copie sono in prestito proprio quando ti servono.
- **Importa una lista.** Incolla il JSON di swudb o un testo: il sito riconosce
  l'archetipo, segna ogni carta come pilastro, comune, scelta rara o mai giocata,
  dice cosa manca rispetto alle altre liste e mostra i matchup. Una lista di un
  meta passato si confronta con l'ultima espansione in cui il suo archetipo è
  stato giocato.
- **Le mie liste.** Le liste importate si salvano, restano private e si
  condividono con un link che si può ritirare in qualsiasi momento.
- **Lista dei desideri.** Le carte che vuoi e quante copie in tutto: quelle che
  segni in collezione si scalano da sole. Si riempie da una lista con un clic o
  dalla scheda di una carta, e si condivide con un link: chi lo apre con un
  account vede quali di quelle carte ha lui da darti.
- **Mi mancano, per giocare.** Nel catalogo, oltre alle carte che non hai, quelle
  di cui hai meno di tre copie (una per leader e basi), su tutte le stampe.
- **Esportazione CSV** della classifica, degli scontri, delle carte di un
  archetipo e della classifica di un torneo, con i filtri che hai attivi.
- **Il nome di una carta mostra la carta**: col mouse sopra, ovunque compaia.
- ***Segna copie* più comodo**: una barra fissa con la lingua, un campo per
  andare a un numero di collezione e il ritorno in cima.

### Corretto

- **Le serialized gold e rose gold di Secrets of Power** stanno sotto la
  Prestige della carta. Prima finivano fra le sue stampe normali, dove nessuno
  cercava una prestige; le copie già segnate restano e passano sotto la Prestige.
- **Il catalogo continua a caricare** le carte successive anche dopo essere
  tornati da una carta: prima, in fondo all'elenco, si fermava.
- **Tornando da una carta il catalogo riparte dal punto in cui eri**, non
  dall'inizio dell'espansione.

## [1.17.0] - 2026-11-06

### Aggiunto

- **Il catalogo si cerca.** Una casella sola legge nome, testo, tratti e keyword
  di ogni carta, in inglese e in tutte le traduzioni: «Annientamento» trova
  Vanquish, gli accenti non servono, e «SOR 10» porta dritti a quella stampa.
- **Filtri veri.** Aspetti (anche «esattamente questi» e «senza aspetto»),
  tipo, arena, rarità, versione, tratti, keyword, artista, carte uniche e
  intervalli di costo, potenza e PF. Si combinano, e tutto finisce
  nell'indirizzo: una ricerca filtrata è un link da mandare.
- **Una pagina per ogni tratto, keyword e artista**, raggiungibile dalla scheda
  della carta: tutte le Mandaloriane, tutte le carte con Sentinella, tutte
  quelle di un illustratore.
- **La collezione nel catalogo.** Con un account si vedono solo le carte che hai,
  quelle che ti mancano, quelle prestate o ricevute; un riepilogo dice quante
  copie hai, quanto valgono e quanto di un'espansione hai già. *Segna copie* mette
  un − e un + sotto ogni stampa di ogni carta (normale, foil, hyperspace,
  hyperspace foil), per riempire la collezione sfogliando.
- **Da una carta alla successiva del set.** La scheda della carta porta alla
  precedente e alla successiva, sulla stessa versione e anche con le frecce della
  tastiera: un raccoglitore si segna senza tornare ogni volta al catalogo.
- **Prestiti con la data.** Si può dire entro quando una carta deve tornare, e il
  ritardo si vede. Si può segnare tornata solo una parte delle copie, e c'è lo
  storico con ogni persona. Nel catalogo, sotto *Prestate* e *Ricevute*, ogni
  prestito ha l'immagine della copia che è uscita.

### Cambiato

- **La lingua di una copia la dici tu.** Finora, se non la sceglievi, ogni copia
  veniva segnata nella lingua in cui leggevi il sito, così un raccoglitore di
  carte inglesi risultava italiano. Ora di partenza è *Non indicata*, e le lingue
  segnate finora sono state tolte, perché erano quasi sempre quella del sito e
  non quella della carta. Se avevi la stessa stampa in due lingue, adesso è una
  riga sola con tutte le copie, e i prestiti restano dov'erano.

### Corretto

- **Chi riceve un prestito lo vede.** La carta mostra le copie che qualcuno ti ha
  prestato, e nel catalogo sono fra le *Ricevute*: prima non comparivano da
  nessuna parte.
- **Il conteggio delle carte del catalogo** non diceva più «0 carte» all'apertura
  della pagina.
- **Dopo l'accesso non serve ricaricare la pagina.** Entrando, il sito continuava
  a mostrarti fuori dall'account finché non ricaricavi.

## [1.16.3] - 2026-11-06

### Corretto

- **Il vincitore di un torneo è chi ha vinto la finale.** Se un evento veniva
  importato a finale giocata ma prima che melee aggiornasse la classifica, il
  primo posto andava alla prima testa di serie, anche quando la finale l'aveva
  vinta l'altro: è successo al Regional Championship di Utrecht. Ora chi ha fatto
  il taglio finale è ordinato dal tabellone, quindi vincitore, piazzamenti e
  conteggi dei top 8 sono giusti anche per gli eventi già in archivio.
- **I premi di Homeworlds sono tutti sotto il loro evento.** Le carte nuove
  dell'event pack dei Regional e dei Sector Qualifier di Homeworlds stavano sotto
  un'intestazione a parte, senza espansione, come se fossero un altro evento.

## [1.16.2] - 2026-10-12

### Corretto

- **Un giorno senza tornei faceva fallire tutto il recupero.** La correzione di
  ieri insegnava all'import a fermarsi quando non riesce a leggere il calendario,
  e un mercoledì qualunque — in cui semplicemente non si gioca — gli sembrava
  esattamente quello: il recupero di un mese moriva al secondo giorno e buttava
  via anche i tornei già trovati. Ora un giorno vuoto è un giorno vuoto, e si
  riconosce dalla forma della tabella invece che dalla frase che ci scrive
  dentro, che cambia con la lingua del sito.
- **Un giorno illeggibile non si porta dietro gli altri.** Finiva tutta
  l'esecuzione; adesso finisce in elenco con la sua data e il suo motivo, e gli
  altri giorni proseguono. Se invece nessun giorno della finestra si lascia
  leggere, l'import si ferma comunque: quello non è un brutto giorno, è il sito
  che è cambiato di nuovo.

## [1.16.1] - 2026-10-12

### Corretto

- **I tornei smettevano di entrare in archivio senza che niente lo dicesse.**
  swu-competitivehub, da cui il sito prende l'elenco degli eventi di ogni
  giorno, ha rifatto le sue pagine: la tabella è cambiata e la data va scritta
  in un altro modo. Il nostro lettore cercava la pagina vecchia, non trovava
  nessun evento, e un giorno senza eventi è indistinguibile da un giorno in cui
  non si è giocato — così l'import si chiudeva come riuscito e l'archivio
  restava fermo. Ora l'elenco si legge dalle pagine nuove, e se la sorgente
  cambia di nuovo l'import si ferma con un errore invece di far finta di aver
  finito. I giorni rimasti indietro si recuperano rilanciando l'import su
  quell'intervallo di date.
- **Un evento che non si riesce a leggere ora lo dice.** Capita per un motivo
  legittimo — melee non ha ancora pubblicato i turni di quel torneo — ma il
  conto dei salvati e quello dei trovati non tornavano e il motivo non compariva
  da nessuna parte. Adesso il risultato dell'import elenca il link, la fase e la
  ragione, ed è pronto per essere ridato all'import quando la fonte si sistema.

## [1.16.0] - 2026-09-28

### Aggiunto

- **Un torneo può essere seguito mentre si gioca.** Finora un evento entrava in
  archivio quando compariva sul calendario di swu-competitivehub, cioè spesso
  dopo che era finito — e certi eventi lì non compaiono affatto. Ora basta il suo
  link di melee: classifica, accoppiamenti e liste si aggiornano a ogni passata,
  quindi un torneo si legge sul sito mentre è in corso.
- **La classifica si guarda come vuoi tu.** Sopra la tabella tre scelte nuove:
  **a che grana** contare — leader e base come sempre, oppure il leader da solo,
  la base, l'aspetto, la coppia di aspetti del leader o il set da cui viene —
  **su quali mazzi** leggerla: tutti, chi ha chiuso in Top 8, o solo i vincitori
  — e **come disegnarla**: la tabella di sempre o un grafico a barre. Sono tre
  domande diverse sulle stesse partite, e finora il sito ne rispondeva una sola.
- **Il grafico a barre.** La lunghezza è la quota di meta, in scala sulla barra
  più alta dell'elenco; accanto, una barra più piccola per lo scarto dal 50% di
  vittorie, disegnata da metà — a destra chi vince più della media, a sinistra
  chi vince meno. I numeri restano scritti accanto: la scala serve a confrontare,
  non a sostituirli. Da telefono è la vista che si legge meglio.
- **Gli aspetti come chiave di lettura.** Raggruppando per *aspetti del leader*
  il formato si legge in una decina di righe colorate invece che in trecento: per
  chi comincia è spesso l'unico modo comprensibile di vedere cosa si sta
  giocando.
- **Confronto fra due ambiti.** Una pagina nuova che prende due tagli
  dell'archivio e mostra la distanza: «com'era prima del ban e com'è dopo»,
  «l'Europa gioca come il Nord America». Ogni lato è un ambito normale con la sua
  barra dei filtri, e la barra dello spostamento è disegnata da metà — a destra
  chi è cresciuto, a sinistra chi è calato. Un mazzo assente da un lato vale zero
  di quota ma non ha percentuale di vittorie: non è stato giocato, non è che
  abbia perso.
- **Com'è fatto il campo.** Sopra la classifica, un riquadro che raggruppa tutto
  il campo e per ogni gruppo mostra due letture accanto: quanto viene portato e
  quanto arriva a vincere, con la distanza fra le due. Le basi sono divise in tre
  — semplice, Force o splash, con abilità — perché tre sono le scelte di
  costruzione; il secondo raggruppamento è il tratto Force sul leader, che è
  un'altra cosa nonostante il nome. Serve a vedere quello che la classifica non
  può dire: ogni archetipo è qualche punto del campo, e un'abitudine condivisa da
  un terzo della sala non si vede finché non si raggruppa per quella.
- **Le colonne della classifica le scegli tu.** Da computer si accendono e si
  spengono, e la scelta resta anche cambiando pagina. Due nuove: **Record**, con
  vittorie, sconfitte e pareggi per esteso, e **Partite %**, le partite vinte
  invece dei match.
- **Anche la matrice degli scontri si guarda come vuoi.** Gli stessi sei assi
  della classifica — e quella **per aspetto è quattro righe per quattro colonne,
  cioè sta in uno schermo**, mentre quella per archetipo va cercata. Più la
  scelta di cosa conta una casella: match o partite, come percentuale o come
  record. Un match lo vince chi prende più partite, quindi le due unità non
  dicono la stessa cosa: un mazzo che vince 2-1 e perde 0-2 sta sopra la media
  sui match e sotto sulle partite.

### Cambiato

- **La classifica comincia prima.** Sulla pagina *Meta* si scorreva quasi due
  schermate di telefono prima di vedere il primo mazzo. I due riquadri di
  contesto — com'è fatto il campo, copertura dei dati — ora dicono la loro riga
  più importante e tengono il resto dietro un *Vedi tutto*; i collegamenti alle
  altre letture stanno accanto al titolo invece che in una fascia propria, e la
  scelta dell'ambito è una riga che scorre di lato invece di tre che vanno a
  capo. Niente è stato tolto: la prima riga di classifica è solo 600 pixel più
  in alto su telefono e 225 su computer.
- **Il piazzamento non è più un filtro nascosto nella barra della classifica.**
  È diventato una delle tre scelte in cima, *Su quali mazzi*, dove si vede. Era
  una delle domande che si fanno più spesso e una delle meno trovate.
- **Ogni scelta sta nell'indirizzo.** «Il formato per aspetti, solo i vincitori»
  è una pagina che si manda a qualcuno, e il tasto indietro del browser
  ripercorre le letture invece di uscire dalla pagina.

### Corretto

- **La matrice restava vuota quando i dati arrivavano dopo la pagina.** Si vedeva
  cambiando qualcosa che obbliga a rileggere l'archivio: la griglia sapeva quante
  righe disegnare e non le disegnava.

## [1.15.0] - 2026-09-24

### Aggiunto

- **Ogni carta ha la sua pagina.** Il nome di una carta, in una lista o nel
  catalogo, ora apre una pagina sua: la figura, **il testo della carta** nella
  tua lingua, il riquadro di schieramento e l'azione epica dei leader, i
  chiarimenti ufficiali dove ci sono, prezzo e stampe, e sotto in quali mazzi si
  gioca e quanto vanno meglio o peggio quelli che la giocano. Fino a ieri il
  catalogo sapeva mostrare una carta ma non collegarla: il riquadro che si apriva
  sulla griglia non aveva un indirizzo da mandare a nessuno.
- **Il testo delle carte, tradotto.** Il catalogo salvava di ogni carta solo i
  suoi numeri e la figura. Ora tiene anche quello che la carta dice — testo,
  schieramento, azione epica, parole chiave, unicità, illustratore — e lo tiene
  in italiano dove l'editore l'ha tradotto. Finché un set nuovo non è tradotto,
  quelle carte restano in inglese invece di restare vuote.
- **Il torneo dice cosa aveva in sala.** Nella pagina di un evento tre schede
  nuove: com'era composta la sala **rispetto al campo** — quali mazzi qui erano
  più portati che nel resto del formato e quali meno — le carte che si sono viste
  lì e altrove no, e il **tabellone** del taglio finale, dai primi incroci alla
  finale, con ogni nome che apre la lista di quel giocatore.
- **Dove si gioca.** Una pagina per paese: i locali che hanno organizzato tornei,
  con l'organizzatore e quanto hanno mosso, e gli eventi già annunciati. La
  scheda di un organizzatore è ora pubblica — quali eventi fa, quanti giocatori,
  da quando; i recapiti restano dietro permesso, dove sono sempre stati.

- **Il catalogo porta alla carta, e tornando indietro sei dov'eri.** Toccare una
  carta nella griglia non apre più un riquadro sopra di essa: apre la sua pagina.
  Tornando indietro la griglia è com'era, con le carte che avevi già scorso e
  nella stessa posizione.

### Cambiato

- **La pagina *Utilizzo carta* non c'è più, e non manca niente.** Chiedeva di
  scegliere una carta da un menu per poi rispondere esattamente quello che
  risponde la pagina di quella carta. Ora quella risposta, filtri compresi, sta
  in fondo alla pagina della carta, e i vecchi indirizzi ci portano da soli.
- **Dentro un torneo, la matrice degli scontri è stata tolta.** Su un solo evento
  quasi ogni casella poggiava su un match: quaranta righe di puntini che non
  dicono niente. Al suo posto la scheda *Meta dell'evento* ora dice la cosa che
  la classifica non dice — **quali mazzi quella sala aveva più del resto del
  formato, e quali meno** — invece di riassumere la classifica con altre parole.

### Corretto

- **Le pagine in italiano arrivavano in inglese alla prima visita.** Chi apriva
  un indirizzo `/it/...` senza essere mai passato dal sito riceveva dal server la
  pagina in inglese, tradotta solo un istante dopo dal browser — ed è esattamente
  quello che vedono un motore di ricerca e l'anteprima di un link condiviso.
- **Le traduzioni delle carte non si aggiornavano da settembre.** Ogni import
  della lingua falliva in silenzio su un campo che non esisteva, quindi nomi e
  sottotitoli erano fermi a quella data e il testo delle carte non arrivava
  affatto.

## [1.14.0] - 2026-09-24

### Corretto

- **Le carte di una lista non finiscono più tutte sotto "Altro".** Chi legge il
  sito in una lingua diversa dall'inglese vedeva ogni unità in fondo, senza
  distinzione fra terra e spazio: il raggruppamento cerca l'arena della carta, e
  la riceveva tradotta. Ora le liste si dividono di nuovo in unità di terra,
  unità spaziali, eventi e potenziamenti in ogni lingua.


### Aggiunto

- **Gli aspetti che restano nel mazzo.** Sotto ogni lista, e nella pagina di ogni
  archetipo, quante copie portano ciascun aspetto: la risposta alla domanda che
  si fa al tavolo quando una carta viene presa dal mazzo e bisogna indovinarne
  l'aspetto. Si contano le copie e non i nomi, una carta con due aspetti conta in
  entrambi — quindi le percentuali sommano oltre cento — e le carte senza aspetto
  hanno una riga propria, perché sono quelle che fanno fallire la scommessa.
  Nella pagina di un archetipo i numeri sono la lista media, non la somma.
- **In cosa una lista si discosta dal suo archetipo.** Accanto alle carte, tre
  elenchi: le carte che meno di un terzo delle altre liste gioca, cioè le scelte
  di chi l'ha costruita; quelle giocate in un numero di copie diverso da quello
  che la maggioranza sceglie; e quelle che almeno l'80% gioca e qui mancano. Le
  soglie sono le stesse che la pagina dell'archetipo usa per dividere
  fondamentali, comuni e flessibili.
- **La classifica dei giocatori.** Tre colonne nuove con cui ordinare, scritte
  come quelle del meta — il numero corretto sopra, sotto in piccolo su cosa
  poggia: **Match vinti %** corretta per quanto uno ha giocato, **Top 8 %** sugli
  eventi con un taglio, e **Eventi in positivo**, cioè in quanti tornei ha vinto
  più match di quanti ne ha persi. La correzione è la stessa usata per gli
  archetipi: chi ha poche prove viene avvicinato alla media del campo, chi ne ha
  tante quasi non si muove — così tre match vinti su tre non battono più
  trecento match al 65%. Con i filtri per paese e periodo diventa la classifica
  nazionale.
- **La pagina di un giocatore dice cosa gioca e come va.** Quattro riquadri
  nuovi: gli archetipi che ha portato con il record di ciascuno, l'andamento mese
  per mese, i suoi matchup personali contro gli altri archetipi e gli avversari
  che ha incontrato più spesso, ciascuno con l'immagine del suo leader o la sua
  foto: un mazzo si riconosce dal leader prima di leggerne il nome. Le iscrizioni
  senza lista pubblicata non contano come archetipo — erano più numerose di
  qualunque mazzo vero e avrebbero vinto ogni classifica — ma i loro match
  restano nel record, perché sono stati giocati.
- **Il sideboard dice quanto è comune ogni risposta.** Accanto a ogni carta,
  quante liste dell'archetipo la tengono in sideboard: quella che hanno tutti è
  il piano condiviso, quella che ha solo lui è la sua lettura del campo.

## [1.13.2] - 2026-09-24

### Cambiato

- **La pagina di una lista mostra la base che il giocatore ha davvero giocato.**
  Finora mostrava l'archetipo: le basi comuni di ogni aspetto valgono come quel
  aspetto, quindi al posto della carta si leggeva *Vigilance*, e dietro quella
  parola stanno quattordici basi diverse in un set solo. Ora si vede la carta,
  con la sua immagine, e sotto l'archetipo con cui viene contata. Le classifiche
  e le statistiche continuano a contare per aspetto, che è quello che rende
  confrontabili i mazzi.

## [1.13.1] - 2026-09-24

### Corretto

- **Una lista che melee non restituisce più non viene più svuotata.** Quando la
  pagina di una decklist viene cancellata o resa privata, melee risponde con una
  pagina senza carte. La rilettura la prendeva per una lista vuota e cancellava
  le carte già registrate; ora la lascia com'è e la segna da rileggere.

## [1.13.0] - 2026-09-09

### Cambiato

- **Le liste si leggono nella tua lingua.** Una lista registrata in francese
  arrivava a schermo in francese, con le caselle delle immagini vuote, in mezzo
  a righe scritte in inglese. Ora ogni carta riconosciuta porta il nome e
  l'immagine della **tua** lingua, qualunque sia quella di chi l'ha registrata;
  il testo originale resta leggibile passandoci sopra il mouse, perché è quello
  che spiega una riga che non si è risolta.
- **Una carta ristampata non è più un nome ambiguo.** *Ouvrir le Feu* restava
  irrisolta perché Open Fire esiste in due set, mentre la stessa lista scritta
  in inglese si risolveva senza problemi. Sono due stampe della stessa carta, e
  ora vengono lette come tali.
- **Leader e base li decide la classifica.** Quando la classifica del torneo e
  il titolo della lista dicono cose diverse, vince la classifica: melee la
  costruisce dal mazzo registrato, mentre il titolo lo scrive il giocatore. La
  lista interviene solo dove la classifica non dice niente.

### Aggiunto

- **La pagina di una lista dice cosa è successo alla lista.** Completa, rifiutata
  da melee, letta solo in parte o mai pubblicata: prima si assomigliavano tutte,
  perché il risultato a schermo era lo stesso, e per distinguerle bisognava
  aprire melee.
- **Risposte valide per una lista sola.** Alcune parole in una decklist non sono
  carte scritte male: sono appunti, o nomi battuti a memoria. Collegarle a una
  carta per sempre sarebbe una bugia sulla prossima lista che le scrive, quindi
  ora si può rispondere **solo per quella lista**, e le riletture successive la
  rispettano.

## [1.12.0] - 2026-09-09

### Aggiunto

- **Una pagina per i nomi risolti a mano.** Finora un collegamento fra un nome e
  una carta si creava dalla pagina delle carte non risolte e poi spariva dalla
  vista: non c'era modo di sapere quanti fossero, chi li avesse scritti e cosa
  stessero ancora reggendo. Ora si vedono tutti, con accanto se sono
  **necessari**, **ridondanti** — le regole automatiche ci arrivano già — o
  **scommesse**, e si possono togliere.

### Cambiato

- **Le citazioni col numero di collezione risolvono da sole.** Una lista che
  scrive `009/264 - S - Dark Maul, Sith Avéré` adesso trova la carta senza che
  nessuno debba collegarla a mano.

### Corretto

- **Un nome che più carte condividono non viene più indovinato.** La protezione
  esisteva ma non copriva il caso per cui era stata scritta: un nome scritto da
  solo aveva già una risposta prima ancora di arrivare al controllo, e rispondeva
  con la prima carta trovata. Ora resta senza risposta, e compare fra le carte
  non risolte.
- Togliere un collegamento che non esiste non risponde più che è stato tolto.

## [1.11.0] - 2026-09-07

### Cambiato

- **Le decklist si leggono come melee le pubblica.** Fino a ieri leggevamo un
  blocco di testo semplice e deducevamo tutto il resto: le zone da quattro parole
  dentro quel testo, e leader e base dal **titolo** della lista quando il testo
  non li dava. Il titolo lo scrive il giocatore, e ne è uscito un archetipo il
  cui leader erano novecento caratteri di elenco di carte. Ora si legge la lista
  vera: le zone sono le sezioni che melee stesso disegna, e ogni carta porta il
  collegamento con cui melee la identifica.
- **Una carta chiamata come un'altra non è più un'incognita.** «Millennium
  Falcon» sono cinque carte diverse, tutte legali insieme: dal nome scritto non
  si può sapere quale, ma melee l'ha già scelta quando ha disegnato la pagina, e
  adesso lo leggiamo da lì. Prima, in un caso, ne veniva scelta una a caso.
- **Una lista che melee dichiara non valida non conta più come mazzo.** Ne
  teniamo leader e base, perché quel marchio riguarda il regolamento del torneo e
  non i nomi, ma le sue carte non entrano da nessuna parte.
- **Una lista letta parziale non entra nelle percentuali delle carte.** Se melee
  dichiara cinquantadue carte e noi ne leggiamo quarantasette, quelle cinque
  mancanti facevano sembrare che il giocatore le avesse lasciate fuori, e
  abbassavano la percentuale di ogni carta di quell'archetipo. Il mazzo resta,
  col suo archetipo e i suoi match.
- **Il riquadro della copertura dice perché una lista manca**: mai pubblicata,
  rifiutata da melee, o letta parziale. Erano un numero solo, e sono tre
  situazioni di tre persone diverse.

### Corretto

- **Un alias non può più essere una scommessa.** Collegare a mano un nome a una
  carta è utile per un refuso o per una traduzione, ma non per un nome che più
  carte condividono: «millenium falcon» scritto con una `n` di meno rispondeva
  *Piece of Junk* ogni volta, e di Millennium Falcon ce ne sono cinque, tutti
  legali insieme. Ora un collegamento del genere viene rifiutato spiegando
  perché, e la risposta giusta la dà la pagina della lista.
- **I titoli inventati non diventano più archetipi.** Un titolo troppo lungo per
  essere il nome di una carta, o che contiene una `&` — che nessuna carta ha —
  non viene più letto come leader. Un leader scritto in un'altra lingua o con un
  refuso continua a passare: sono decklist vere, e rifiutarle per prendere le
  poche false costerebbe più di quanto valga.

## [1.10.2] - 2026-09-14

### Corretto

- **Il sito non si blocca più per chi ha fatto l'accesso.** Aprire una pagina
  da loggati manda una dozzina di richieste insieme, tutte con la stessa
  sessione, e ognuna aggiornava la sessione tenendola bloccata finché non aveva
  finito. Bastava una pagina per metterle in coda a vicenda: il sito smetteva di
  rispondere a tutti, anche a chi non era loggato, finché il server non veniva
  riavviato qualche minuto dopo. Era il motivo per cui a volte il sito non si
  apriva e in una finestra anonima sì.

## [1.10.1] - 2026-09-14

### Corretto

- **La home non si blocca più su un archivio grande.** Il riquadro delle carte in
  evidenza leggeva tutte le carte di tutte le liste mai registrate prima di
  restringersi al periodo scelto: su un archivio di poche decine di tornei non si
  notava, su quello vero teneva ferma la pagina finché non scadeva. Ora legge
  solo le liste del periodo.

## [1.10.0] - 2026-09-07

### Aggiunto

- **Ban e rotazioni, in pubblico.** Una pagina con la storia del formato: ogni
  annuncio, il giorno in cui ha avuto effetto, le carte che ha toccato, e il
  confronto fra il periodo che ha chiuso e quello che ha aperto — le uniche due
  finestre in cui le carte legali non si sono mosse. Per ogni archetipo la quota
  di prima, quella di dopo e i punti di scarto. L'indirizzo contiene l'annuncio
  che stai leggendo, quindi un confronto si può mandare a qualcuno.
- **I prossimi quattro fine settimana**, in cima alla pagina *Tornei*. Sono
  eventi annunciati, raccolti dal calendario di swu-competitivehub.com e mostrati
  come li pubblica, con il collegamento all'annuncio. Accanto a ogni weekend c'è
  quanti di quegli eventi sono già arrivati sul nostro registro, e una spunta
  segna quali: la differenza fra annunciato e importato è quello che nessuna
  pagina di risultati può dire.
- **Il weekend in corso**, sulla dashboard. Cosa è già arrivato, **chi ha già
  vinto** con il mazzo che ha portato, i **tre archetipi in testa** — dichiarati
  provvisori, perché un fine settimana importato a metà non è un metagame — e il
  confronto con la settimana scorsa **allo stesso punto della sua settimana**,
  perché contro un weekend finito un sabato pomeriggio sembrerebbe sempre un
  crollo. Sotto, quando il registro è stato aggiornato l'ultima volta: senza
  quella riga «3 tornei» e «l'import non è ancora passato» si leggono uguale. Il
  sabato, la domenica e il lunedì si aggiorna da solo.

### Cambiato

- **Cambiare sezione è di nuovo immediato.** Da quando le pagine hanno cominciato
  ad arrivare già scritte dal server — che è ciò che permette di condividerne il
  link e di farsi trovare — cliccare una voce del menu faceva aspettare il giro
  completo prima di disegnare qualunque cosa: fra un decimo e un quarto di
  secondo, di più su un archivio grande. Ora la pagina compare subito e i numeri
  la riempiono un attimo dopo, come faceva prima. Chi arriva da un link condiviso
  o da un motore di ricerca continua a ricevere la pagina completa: sono due
  situazioni diverse e ora sono trattate diversamente. Vale per **tutte** le voci
  del menu, *Settimana* e *Ban e rotazioni* comprese — che erano le più lente di
  tutte e ora aprono come le altre, con il report e il confronto che compaiono un
  istante dopo il resto della pagina.
- **Durante il fine settimana i risultati arrivano ogni tre ore** invece che una
  volta al giorno, dal primo pomeriggio a notte. È quello che rende vivo il
  riquadro qui sopra.
- **Il resoconto settimanale su Discord esce a mezzogiorno** invece che alle
  dieci, dopo che gli import del lunedì mattina hanno finito. Alle dieci aveva
  un'ora di margine, e un lunedì con molti eventi grossi avrebbe pubblicato un
  resoconto sulla settimana precedente senza dirlo.

### Corretto

- Nella pagina *Ban e rotazioni* ogni carta **mostra la sua figura e il suo
  sottotitolo**. Gli annunci scrivono «Boba Fett», e di Boba Fett esistono quattro
  leader: col solo nome non si poteva disegnare niente senza rischiare di
  disegnare la carta sbagliata. Ora la carta esatta è registrata con set e numero,
  e i **leader si vedono per intero** — la loro carta è stampata in orizzontale e
  stava in una cornice verticale.
- Nel calendario dei prossimi weekend il **collegamento all'annuncio finiva sotto
  la barra di scorrimento**, e la riga che dichiara la fonte ora è un
  **collegamento** al loro elenco: se una città risulta nel paese sbagliato —
  Abbiategrasso in Repubblica Ceca, per dirne una vera — l'errore è nella fonte, e
  si può andare a verificarlo.
- **Come si è mossa la settimana**, nel report settimanale. Tutti gli archetipi
  della settimana, non i tre più grandi per verso: ogni traccia va da dove il
  mazzo stava la settimana prima a dove sta adesso, sulla stessa scala per tutti.
  Serve a rispondere a «la settimana si è mossa?», che un elenco dei tre più
  grandi non può fare — i tre più grandi ci sono comunque.
- **Cinque scorciatoie temporali** sopra la barra dei filtri — ultimi 7 giorni,
  ultimi 30, periodo in corso, set in corso, sempre — ognuna con **quanti mazzi**
  ci sono dentro scritto sopra, così scegliere un ambito è scegliere una
  dimensione del campione.
- Nell'andamento nel tempo si possono ora scegliere **fino a sei archetipi** per
  nome invece di prendere i primi della classifica, e le metriche disegnabili
  sono quattro: quota di meta, vittorie, conversione al Top 8 e numero di mazzi.
- Sulla pagina di un archetipo, sotto la quota di meta, **quanto si è mosso
  nell'ultimo fine settimana concluso**.
- La copertura sulla pagina *Tornei* ora si legge anche **settimana per
  settimana**, e nomina l'organizzatore degli eventi senza classifica.
- **L'invito al canale Discord** in fondo a ogni pagina.

## [1.9.0] - 2026-09-07

### Corretto

- **Il periodo in corso non si congela più.** Scegliendo l'ultimo periodo di un
  formato l'ambito veniva salvato come intervallo chiuso, e alla visita
  successiva la classifica si fermava al giorno in cui l'avevi scelto: mancavano
  i tornei giocati nel frattempo, senza niente a dirlo. Ora quel periodo si legge
  «dal … a oggi» e resta valido.
- **«Torna alla classifica» torna alla classifica.** Cambiare popolazione o
  avversario sulla pagina di un archetipo riempiva la cronologia, così il tasto
  indietro ripercorreva le viste provate invece di lasciare la pagina.
- Nel report settimanale il numero di **archetipi** contava le righe mostrate,
  quindi diceva 12 ogni settimana. Ora conta gli archetipi portati.
- Negli **scontri che si sono mossi** lo stesso matchup compariva due volte, una
  per lato, e comparivano anche gli specchi — che sono al 50% per costruzione e
  non possono muoversi.
- **Il mazzo mostrato accanto a un giocatore era il più giocato**, e vinceva
  «Unknown» dove le liste non risolte erano la maggioranza. Ora nell'elenco dei
  giocatori è l'**ultimo** mazzo registrato — quello che dice cosa sta giocando
  adesso — e nella tabella per set della sua scheda è il mazzo **di quel
  risultato**, accanto al piazzamento che ha ottenuto. Le liste non risolte non
  entrano né nell'uno né nell'altro.

### Cambiato

- **La navigazione è una colonna a sinistra**, su schermo largo. Le voci con
  sotto-pagine si aprono, quella della pagina che stai leggendo si apre da sola,
  e il pulsante in cima riduce tutto a icone — con la scelta ricordata. Accesso,
  lingua e tema stanno in fondo alla colonna. Sotto i 1024 pixel non cambia
  niente: barra in alto e schede in fondo come prima.
- Le pagine usano ora la larghezza che il layout centrato buttava via sui
  monitor grandi, e su schermo largo non c'è più una barra a mangiarsi una
  fascia in cima.

### Aggiunto

- **La settimana.** Una pagina che non risponde a «com'è il meta» ma a «cosa è
  cambiato da quando ho guardato l'ultima volta»: quanti tornei e quante
  iscrizioni rispetto alla settimana prima, chi ha vinto gli eventi più grandi,
  quali mazzi sono saliti e scesi, quali sono comparsi adesso.
- **Gli scontri che si sono mossi**, confrontati con lo stesso scontro in tutto
  quello che è stato giocato prima di quella settimana — non con il 50%. Un
  matchup al 60% non è una notizia se è sempre stato al 60%.
- **Le carte mai viste prima**: quelle che nessuna lista aveva registrato nel
  mazzo principale fino a quella settimana.
- **Ogni settimana ha il suo indirizzo e resta per sempre.** In fondo alla
  pagina c'è l'archivio di tutte, e ognuna si apre da sola. Una settimana senza
  tornei non ha una pagina.
- **Il resoconto arriva sul Discord.** Il lunedì il canale riceve i primi tre
  mazzi, chi ha vinto l'evento più grande e il collegamento alla pagina.

### Cambiato

- Il fine settimana di tornei è ora un'unità sola per tutto il sito: una
  settimana va da lunedì a domenica, così sabato e domenica restano insieme, e
  prende il nome dal proprio sabato.

## [1.8.0] - 2026-09-06

### Aggiunto

- **La pagina «Metodo».** Ogni formula del sito spiegata per chi legge i dati:
  le tre convenzioni che valgono ovunque, perché le percentuali sono smussate e
  di quanto, da dove esce la soglia sotto cui un numero diventa grigio, come
  nasce il punteggio della classifica, come si leggono le carte con e senza, e
  cosa non facciamo di proposito. In italiano e in inglese, con una voce sua nel
  menu in alto.
- Dentro c'è anche il **metodo degli altri siti**, descritto senza caricature:
  cosa fa il KyberScore di swumetastats, cosa dichiara swubase sui suoi
  matchup, e in cosa il nostro conto è diverso.
- **Sopra ogni tabella, i collegamenti alla spiegazione** della colonna che stai
  guardando. Dove una sezione ha una sua nota, il punto interrogativo accanto al
  titolo la apre lì, senza lasciare la pagina.
- **La copertura dell'ambito, dichiarata.** Sulle pagine di meta un riquadro
  dice quanti eventi risultano sul registro, quanti hanno pubblicato la
  classifica, quante liste sono state registrate, e **nomina uno per uno** gli
  eventi che non hanno pubblicato niente. Quegli eventi non entrano in nessun
  numero, e adesso si sa quali sono.
- **La data dell'ultimo aggiornamento**, nello stesso riquadro: ultimo torneo
  importato e ultimo passaggio dell'importatore.
- **Avvisi che compaiono solo quando servono.** Scegliendo un taglio, la pagina
  avverte che le percentuali di vittoria salgono per costruzione. La matrice
  degli scontri dice che gli specchi sono inclusi. Spariscono quando la
  distorsione non è attiva.

### Cambiato

- **Un periodo senza tornei non svuota più la classifica.** Nei giorni dopo un
  ban la pagina mostra il periodo precedente, con l'avviso in evidenza e un
  pulsante per adottarlo.
- La colonna **Meta %** porta ora il suo denominatore, come le altre tre: la
  quota è una frazione e finora se ne vedeva solo la metà.
- Il grigio dei campioni deboli è ora la stessa cosa su tutte le pagine, non
  tre versioni che si somigliavano.

## [1.7.0] - 2026-09-06

### Aggiunto

- **Ogni archetipo ha una pagina sua.** Cliccando una coppia leader + base si
  apre una pagina con un indirizzo proprio, che si può mandare a qualcuno:
  posizione, percentuali di vittoria, quota di meta, e ogni numero col campione
  su cui è calcolato.
- Dentro, **di cosa è fatto il mazzo**: le carte divise in nucleo, comuni e
  flessibili con la soglia scritta accanto, main e sideboard separati, e per
  ogni carta quante copie ne girano le liste.
- **Lo scarto**: quanto vince chi porta una carta rispetto a chi, nello stesso
  archetipo, la lascia fuori. È la colonna che dice se una carta flessibile sta
  guadagnando il suo posto. Resta vuota quando chi la esclude è troppo poco
  perché il confronto dica qualcosa.
- Tre pulsanti ricalcolano le carte su **tutte le liste, solo i Top 8 o solo i
  vincitori**, per vedere cosa distingue una lista che vince da una che
  partecipa.
- In fondo alla pagina, i matchup migliori e peggiori e le liste vere
  dell'archetipo.
- Lo scarto compare solo quando **entrambi** i gruppi confrontati hanno
  abbastanza liste e abbastanza partite, e quando manca dice quale dei due è
  troppo sottile invece di lasciare un trattino.
- Nel sideboard la diffusione è quella del sideboard: prima ripeteva quella del
  mazzo principale, e una carta in un solo sideboard risultava al 100%.

- **I filtri ci sono anche sulla pagina dell'archetipo**, gli stessi della
  classifica: set, formato, periodo, paese, tipo di torneo e taglio ricalcolano
  tutta la pagina. Restringere a un ambito in cui l'archetipo non è mai stato
  registrato ora lo dice, invece di rispondere «pagina non trovata».

- Dentro la pagina dell'archetipo, ogni carta porta ora anche **le vittorie per
  numero di copie** (una, due o tre) e la colonna **Senza**, cioè le liste che in
  quella zona non ce l'hanno.
- **Solo contro.** Si sceglie un avversario e le due tabelle delle carte si
  ricalcolano sulle sole partite giocate contro quell'archetipo. Si sceglie anche
  cliccando un nome nella tabella dei matchup.

### Cambiato

- **Il rendimento delle carte non è più una pagina a parte: è dentro la pagina
  dell'archetipo.** Tutto quello che mostrava — copie, colonna Senza, avversario
  singolo, elenco completo dei matchup — è lì, insieme a quello che la pagina
  dell'archetipo aveva già. I vecchi indirizzi continuano a funzionare e portano
  al mazzo giusto.
- **Le percentuali non si somigliano più.** Nelle tabelle delle carte una
  diffusione è una barra lunga quanto se stessa, una percentuale di vittoria è
  una cella tinta di verde o di rosso rispetto alla media dell'archetipo, e lo
  scarto resta l'unico numero col segno. Sotto la soglia di campione la cella
  resta neutra.
- **Il taglio non è più anche un filtro** sulla pagina dell'archetipo: sono i tre
  pulsanti sopra le tabelle. Erano due controlli con lo stesso nome e due
  significati diversi.
- **La pagina non si allunga più con il mazzo.** Carte, matchup e liste stanno in
  riquadri che scorrono dentro di sé: niente si apre e niente si chiude, e su uno
  schermo largo mazzo principale e sideboard stanno affiancati.
- Ovunque compaia una coppia leader + base, il collegamento porta alla pagina
  dell'archetipo.
- **Nel sideboard lo scarto confronta chi ha la carta in sideboard con chi non
  ce l'ha in sideboard.** Prima confrontava chi la giocava in una zona qualsiasi
  con chi non la giocava affatto, e una carta che tutti hanno nel mazzo
  principale risultava «quasi tutte la giocano» anche sotto il sideboard.

### Corretto

- **Scegliere un periodo non blocca più il sito.** Selezionare un periodo dentro
  un set faceva comparire due volte lo stesso filtro fra le etichette in cima
  alla barra, e da lì in poi la pagina non rispondeva più ai clic — su ogni
  pagina, finché il filtro restava applicato.

## [1.6.0] - 2026-09-04

### Aggiunto

- **La lingua è nell'indirizzo.** `/meta` è la pagina in inglese, `/it/meta` la
  stessa in italiano. Un link mandato a qualcuno arriva nella lingua in cui è
  stato copiato, e ogni pagina esiste in entrambe invece che in quella scelta
  dal browser di chi guarda.
- I link condivisi mostrano un riquadro con il nome, i numeri principali e chi
  ha giocato cosa, non solo una riga di testo.

### Cambiato

- Le risposte pubbliche del sito si possono ora tenere in cache per un minuto:
  a parità di dati il sito regge molto più traffico, e quello che cambia
  quando arriva un import continua ad aggiornarsi.

## [1.5.0] - 2026-09-04

### Cambiato

- **Le pagine arrivano già scritte.** Meta, scontri, tornei, liste, giocatori,
  catalogo, notizie e novità non si riempiono più dopo essere comparse: il
  contenuto è nella pagina fin dal primo istante. Su una connessione lenta la
  differenza è fra vedere i dati e vedere una cornice vuota.
- **Un link condiviso mostra di cosa parla.** Incollando l'indirizzo di un
  torneo, di una lista o di un giocatore in una chat compare il nome, la data e
  una riga che dice cosa c'è dentro.
- Ogni pagina ha un titolo suo, che dice cosa contiene invece di ripetere il
  nome della sezione: la pagina di un torneo si chiama con il torneo, quella di
  una lista con il mazzo e chi lo ha giocato.

### Aggiunto

- In fondo a ogni pagina c'è l'elenco di tutte le sezioni pubbliche, per non
  dover risalire in cima a una lista lunga.

## [1.4.0] - 2026-09-04

### Cambiato

- **Il sito si legge senza account.** Meta, classifica, andamento nel tempo,
  rendimento delle carte, scontri, decklist, tornei, giocatori, catalogo,
  notizie e novità si aprono senza registrarsi e senza schermata di accesso in
  mezzo. Un link condiviso porta alla pagina, non al modulo di accesso.
- **La home è la dashboard.** L'indirizzo del sito, senza niente dopo, apre i
  numeri del periodo, i primi archetipi, gli ultimi tornei e le carte del
  momento. Il vecchio indirizzo `/dashboard` porta lì.
- L'account resta necessario per le cose che il sito deve scriversi da qualche
  parte — il conteggio delle proprie copie, i prestiti, i filtri ricordati fra
  una visita e l'altra — e per le pagine di amministrazione, che non compaiono
  più nel menu di chi non ha un account.
- *Prova come ospite* non è più in fondo alla pagina di accesso: compare nel
  Catalogo, al posto del conteggio delle copie, cioè nel punto in cui un account
  comincia davvero a servire. Chi lo usa resta sulla carta che stava guardando.
- Uscendo si torna alla home invece che al modulo di accesso: quello che si
  stava leggendo è leggibile lo stesso.
- Una pagina riservata raggiunta senza essere entrati riporta all'accesso e, una
  volta entrati, alla pagina che si voleva.

## [1.3.0] - 2026-09-02

### Aggiunto

- La collezione vive nel Catalogo e non ha più pagine sue. Ogni carta mostra
  quante ne hai di quella versione — la tile del promo risponde per il promo,
  quella normale per la normale — e aprendola c'è *Le tue copie*: tutte le
  versioni che possiedi, quante sono in prestito, chi le ha, e da lì si presta e
  si segna la restituzione.
- Nel percorso di una decklist ogni turno mostra la carta del leader
  dell'avversario, non solo il nome.

### Corretto

- Leggendo il sito in una lingua diversa dall'inglese, le stampe speciali —
  Prestige, Showcase, Hyperspace — mostravano l'immagine e la rarità della copia
  normale. Immagine e rarità appartengono alla stampa, non alla carta.
- Il conteggio sulla carta contava una singola stampa invece della versione, e
  chi aveva due copie foil se le vedeva date per zero.
- Il numero di copie era scritto sopra l'illustrazione, dove spesso era
  illeggibile; ora sta nella riga con set e prezzo.
- Una base senza aspetto — l'unica stampata è Lake Country — veniva letta come
  non riconosciuta nelle classifiche, che la raggruppavano sotto il nome scritto
  dal torneo invece che sotto quello di catalogo. Lo stesso mazzo compariva con
  due nomi diversi a seconda della pagina, e in una lista non inglese come due
  archetipi distinti.
- Leader e base erano separati da tre segni diversi a seconda della pagina.

## [1.2.0] - 2026-09-02

### Aggiunto

- Accesso come ospite: dalla pagina di accesso si entra senza registrarsi e si
  vede tutto. Salvare qualcosa richiede un account, e l'app lo dice invece di
  limitarsi a non funzionare.
- Sezione Accessi, per chi amministra: quante persone entrano ogni giorno e da
  quale porta. Di ogni accesso è registrato solo quando e come — nessun
  indirizzo IP.

- Le carte si vedono nella lingua scelta: sottotitolo, tratti, arene, rarità,
  nome del set e immagine, in inglese, italiano, francese, tedesco e spagnolo.
  Alla prima visita la lingua viene presa dal browser, con l'inglese come
  ricaduta. Una carta non ancora tradotta resta in inglese da sola.
- Collezione dentro il Catalogo: ogni carta mostra **quante ne hai** senza
  aprire niente, e aprendola si sceglie la stampa — Standard, Hyperspace Foil,
  Showcase, Weekly Play (il promo dei tornei) — e si dice quante con `+1` e
  `-1`. Il colore va dal rosso di quando non ne hai al verde pieno del playset.
  La pagina Collezione resta il registro di tutto quello che possiedi.
- Prestiti: a chi hai dato quali copie e quante, e quando tornano. Si presta a
  un iscritto — scelto per nome, così la vede anche lui nella sua pagina — o a
  chiunque altro scrivendone il nome, perché non tutti vogliono un account.
- Le decklist registrate in una lingua diversa dall'inglese ora si agganciano
  al catalogo da sole: la grafia tradotta viene riconosciuta, e quelle carte non
  finiscono più fra le irrisolte da sistemare a mano.

### Corretto

- L'elenco delle versioni ordinava per data e poi per ordine di inserimento,
  quindi due rilasci nello stesso giorno comparivano al contrario.

- Le carte lette dai tornei non venivano mai ricollegate al catalogo dopo un
  import: il confronto avveniva fra la forma normalizzata di un nome e il nome
  grezzo, che non possono combaciare. È il motivo per cui l'elenco delle carte
  non risolte cresceva senza svuotarsi mai.
- Le liste registrate senza dare un nome arrivavano da melee con scritto
  "Decklist", e quella parola veniva letta come il nome di un leader: era il
  leader più giocato del sito, su centinaia di mazzi che in realtà non
  esistono. Ora conta come mazzo mancante, che è quello che è.
- Le liste rotte all'origine — quelle in cui melee non separa leader, base e
  mazzo — producevano un'iscrizione con un leader a caso e nessuna carta. Ora
  vengono lette come lista assente.
- I nomi preceduti dal numero di collezione (`135/257 Dark Maul, Se Venge
  Enfin`) non trovavano nulla in catalogo. Lo stesso per la citazione
  completa (`SOR•FR - 072/252 - U - Retranché`).
- La pagina che lancia un job mostrava nome del job, campi e spiegazioni sempre
  in inglese, anche leggendo il sito in italiano.

## [1.1.1] - 2026-09-02

### Corretto

- Il riquadro delle novità compariva nell'angolo in alto a sinistra, sopra il
  menu, invece che al centro dello schermo. Stessa correzione per i riquadri di
  conferma.
- Gli annunci dei rilasci su Discord uscivano solo in italiano. Ora ogni versione
  è pubblicata in entrambe le lingue, una sotto l'altra.
- Le date nel filtro Periodo erano scritte in formato grezzo, `2025-07-13`,
  invece che come ovunque nel sito, `13/07/2025`.

## [1.1.0] - 2026-09-01

### Aggiunto

- Nella pagina di una decklist ora c'è il percorso del torneo: turno per turno,
  contro chi si è giocato e con quale mazzo, come è finita e con che punteggio.
  Il nome dell'avversario apre la sua lista.

### Corretto

- La sospensione di Cad Bane era registrata al giorno dell'annuncio invece che a
  quello in cui è entrata in vigore, e spezzava il filtro Periodo una settimana
  troppo presto.

## [1.0.0] - 2026-09-01

### Aggiunto

- Registrazione pubblica: chiunque può crearsi un account dal sito, senza invito.
  L'indirizzo va confermato con il link che arriva per email prima del primo accesso.
- Le novità di ogni rilascio compaiono all'ingresso, una volta sola per versione,
  e sono sempre rileggibili dalla pagina Novità.
- La versione in uso è scritta in fondo a ogni pagina e porta alle sue note.
- Server Discord della comunità, per segnalare bug e chiedere funzioni nuove.
