# Guida a metanalysis

Come si legge ogni pagina e cosa significano i numeri.

> **Questo file va tenuto aggiornato.** È la fonte della guida che viene
> distribuita a chi usa il software. Ogni modifica che cambia una pagina — una
> colonna nuova, una soglia diversa, un filtro tolto, una formula rivista — si
> chiude solo quando la sezione corrispondente qui sotto dice ancora il vero.
> La regola è scritta anche in `CLAUDE.md`.

---

## Cos'è

metanalysis raccoglie i risultati dei tornei di Star Wars: Unlimited da
swu-competitivehub e melee.gg, li incrocia con il catalogo carte di swu-db e
dice quali mazzi contano nel meta, quanto vincono e contro chi.

I dati arrivano da soli: un job pianificato scarica ogni giorno i tornei del
giorno prima. Non c'è niente da inserire a mano.

## Cinque parole che tornano ovunque

Senza queste il resto non si legge.

**Iscrizione.** Un giocatore, un mazzo, un torneo. È l'unità con cui si conta la
presenza nel meta: un mazzo portato da 400 persone ha 400 iscrizioni. Piazzamento,
leader, base e lista sono attaccati all'iscrizione, non al giocatore.

**Archetipo.** Un mazzo è identificato da **leader + base**, niente altro. Se la
base è una comune (una base generica di aspetto) l'archetipo prende il nome
dell'aspetto: `Capital City` diventa `Vigilance`. Se la base è più rara, dà il
nome all'archetipo: `Security Complex`. Le comuni di LOF e LAW aggiungono il
suffisso ` Force` o ` Splash`.

**Match e partita.** Un *match* è uno scontro fra due giocatori, si vince o si
perde. Una *partita* è un singolo gioco dentro quel match (un 2-1 sono tre
partite). Dove non è specificato, le percentuali di vittoria sono **sui match**,
perché è quello che decide una classifica. Un pareggio vale mezza vittoria.

**Bye.** I turni senza avversario non contano in nessuna percentuale: sono una
proprietà del tabellone, non del mazzo.

**Ambito (i filtri).** Quasi ogni numero dell'app è calcolato dentro l'ambito
scelto in alto. Cambiare set o formato non filtra una lista già calcolata:
ricalcola tutto da capo.

## La barra dei filtri

Chiusa di default, si apre col titolo **Filtri**; il numero fra parentesi dice
quanti sono attivi.

| Filtro | Cosa fa |
|---|---|
| **Set** | Un solo set alla volta. Di default il più recente |
| **Formato** | Premier, Limited o Eternal. Di default Premier |
| **Paese** | Un solo paese |
| **Tipo** | Il tipo di evento (Planetary Qualifier, Store Showdown…) |
| **Data** | Intervallo, estremi **inclusi**. Un clic sceglie l'inizio, il secondo la fine; cliccando due volte lo stesso giorno si ottiene quel giorno soltanto |
| **Piazzamento** | Solo le iscrizioni che hanno fatto un certo taglio (Top 8, 16, 32, 64). Presente solo dove le righe sono mazzi |

Tutti a valore singolo, di proposito: due set o due formati mediati insieme
descrivono un meta che nessuno ha giocato, e dal numero non si capisce quale dei
due si sta guardando.

**L'ambito viene ricordato** e ti segue fra Meta, Scontri, Tornei e le loro
sotto-pagine, così i numeri non cambiano significato passando da una all'altra.
Fa eccezione **Giocatori**: lì la carriera è la carriera, e filtrarla per set
darebbe risposte diverse dalla scheda che apri cliccandoci sopra.

**L'indirizzo della pagina contiene i filtri.** Copiare l'URL e mandarlo a
qualcuno gli fa vedere esattamente la stessa vista, filtri compresi. Chi lo
riceve non si vede sovrascritto il proprio ambito.

## Tornare indietro ti riporta dov'eri

Aprire un dettaglio e tornare indietro col pulsante del browser rimette la
pagina esattamente com'era: stessa riga sotto il cursore, stesso punto della
lista, stessa scheda di round aperta su un torneo. Vale ovunque ci sia un
dettaglio da aprire.

Su liste lunghe le righe si ricaricano per un istante prima che la posizione
venga ripresa — non stanno cambiando, stanno tornando.

**Cambiare un filtro riparte dall'inizio**, ed è voluto: la posizione di prima
era una riga di un'altra lista, e riproporla significherebbe fermarsi su un
mazzo diverso da quello che stavi guardando. Anche arrivare a una lista dal menu
la apre in cima, non dove qualcuno era rimasto ieri.

## Quando un numero è grigio

Un numero grigio significa *poggia su troppo poco per essere letto*, non "zero".

La soglia non è mai un numero fisso: si ricava dai dati che hai a schermo.
Concretamente è la radice quadrata della media del campione — è il ritmo con cui
cala l'errore su una percentuale. Serve perché "sotto 6 match" vuol dire tutto in
un set appena uscito e niente dopo tre mesi di tornei; e soprattutto perché
mettendo il filtro Top 8 il campione si assottiglia, e con una soglia fissa
diventerebbe grigio tutto insieme.

Stessa idea, applicata ai numeri invece che al colore: **le percentuali su pochi
dati vengono avvicinate alla media del campo**, tanto più quanto meno dati ci
sono. Un mazzo giocato una volta e vinto una volta non è un mazzo al 100%. Sotto
la percentuale c'è sempre il dato grezzo, così il conto vero resta visibile.

---

# Le pagine

## Meta

La classifica. Una riga per archetipo, ordinata per punteggio.

| Colonna | Cosa dice |
|---|---|
| **#** | Posizione nell'ordinamento a schermo. Riordinando per un'altra colonna si rinumera |
| **Mazzo** | Leader e base. Cliccando si apre il rendimento delle carte di quel mazzo |
| **Match** | Match giocati dai mazzi di quell'archetipo, bye esclusi |
| **Vittorie %** | Match vinti, pareggio = mezza vittoria. Sotto la grezza |
| **Top 8 %** | Quota di conversione: vedi sotto |
| **Meta %** | Quota di iscrizioni sul totale. La barra è piena al 15% |
| **Totale** | Il punteggio, da 0 a 100. Il dettaglio è nel tooltip |

Da telefono la tabella diventa una scheda per mazzo con ogni numero etichettato,
e i pulsanti in alto scelgono l'ordinamento.

### Il punteggio

`Totale = punteggio presenza + punteggio vittorie`, al massimo 40 + 60.

- **Presenza (max 40)**: cresce con la quota di meta, ma in scala logaritmica e
  con un tetto al 15%. Oltre quella quota un mazzo non guadagna più: è già il
  mazzo da battere.
- **Vittorie (max 60)**: curva logistica centrata sul 50%. Un mazzo esattamente
  al 50% prende metà del peso; più si allontana, più sale o scende, senza mai
  toccare gli estremi.

**Il Top 8 % non entra nel punteggio.** È informativo e ordinabile.

Il punteggio risponde a "quanto conta questo mazzo nel meta", che non è la stessa
domanda di "qual è il mazzo più forte": un mazzo fortissimo ma quasi non giocato
resta sotto uno buono e ovunque, perché nel meta pesa meno.

### Come leggere il Top 8 %

Delle iscrizioni di quel mazzo a eventi da **16 giocatori in su**, quante hanno
chiuso nei primi 8. Gli eventi più piccoli sono esclusi: in un torneo da 12
persone il top 8 lo fa metà della sala, e conteggiarlo direbbe a quali eventi è
stato portato il mazzo, non quanto è buono.

**Il metro non è 50% né 100%: è la media del campo**, che vale circa
`8 / dimensione media dei tornei` — con tornei da qualche centinaio di persone
sta intorno al 3%. Quindi un 5.6% è quasi il doppio della media, e un 1.6% è la
metà. Letto in assoluto sembra un numero misero; letto sul metro giusto dice
molto.

Sopra c'è la stima smussata (quella su cui ordina la colonna), sotto la grezza e
il numero di iscrizioni su cui poggia.

> **Attenzione**: col filtro **Piazzamento** attivo questa colonna perde senso.
> Quel filtro tiene solo le iscrizioni che hanno fatto il taglio, quindi
> numeratore e denominatore coincidono.

## Meta nel tempo

Le stesse voci della classifica, tagliate per settimana o per mese, per vedere
chi sta salendo e chi sta scendendo. La classifica dice cos'è forte; questa dice
cosa si sta muovendo.

Due metriche, quota di meta e percentuale di vittorie, con la scala condivisa fra
tutti i mazzi, così le forme dei grafici si confrontano davvero. La quota è
calcolata sul periodo (denominatore: le iscrizioni di quella settimana), non
sull'intervallo intero, così resta confrontabile mentre la partecipazione cresce.

La percentuale di vittorie qui è **grezza**: lo smussamento ha bisogno di una
popolazione verso cui tirare, e una settimana non lo è. Le settimane troppo
sottili non mostrano il dato invece di mostrarne uno inventato. L'ordine dei
mazzi è quello della classifica.

## Rendimento delle carte

Ci si arriva cliccando un mazzo dalla classifica. Risponde a: *dentro questo
archetipo, quali carte si meritano lo slot*.

In alto arte del leader e della base, e la **media dell'archetipo**: è il metro
contro cui si leggono tutte le celle sotto.

La tabella ha una riga per carta e una colonna per numero di copie, separate fra
mazzo principale e sideboard: una carta in 3 copie e la stessa in 1 sono due
scelte diverse, sommarle nasconde esattamente il confronto che stai cercando.
Ogni cella è la percentuale di vittoria dei mazzi che giocano quella carta in
quel numero di copie, con sotto quanti mazzi sono.

La colonna **Senza** è il gruppo di controllo: i mazzi dell'archetipo che quella
carta non la giocano affatto. Senza di lei una carta si può confrontare solo con
la media dell'archetipo — di cui però fa parte, quindi una carta che giocano
tutti sembra sempre non fare niente. Un trattino significa che la giocano tutti e
non c'è nulla con cui confrontare.

Verde e rosso sono rispetto alla media dell'archetipo, non rispetto al 50%.

**I matchup stanno in fondo**, chiusi, con i tre migliori e i tre peggiori sempre
visibili. La lista intera si apre col pulsante: è la stessa informazione della
matrice, ma già filtrata sul mazzo che ti interessa, senza doverti cercare la
riga giusta in una griglia.

## Utilizzo carta

Il rovescio della pagina precedente: si sceglie una carta e si vede **chi la
gioca**. È la domanda che pone un set nuovo, quando nessuno sa ancora in quali
gusci finirà.

In cima, il riepilogo della carta su tutto l'ambito filtrato. Ogni numero porta
sotto di sé il conto da cui esce, così non serve tenere a mente i denominatori.

*Quanto si gioca:*

- **Mazzi che la giocano** — la quota sull'intero campo, con sotto i mazzi
  contati e il totale.
- **Archetipi che la giocano** — su quanti ce ne sono nell'ambito. Distingue la
  carta che sta ovunque da quella che sta in un guscio solo.
- **Copie per mazzo** — la media fra chi la gioca, sulle 3 consentite.
- **La gioca al massimo** — la quota di chi ne mette 3. Alta significa carta
  cardine; bassa, con una media bassa, significa scelta a una copia.

*Come va a chi la gioca:*

- **Partite vinte con la carta** — dai mazzi che la giocano.
- **Partite vinte senza** — dai mazzi degli **stessi archetipi** che l'hanno
  lasciata fuori. È il confronto giusto: contro la media di tutto il campo si
  misurerebbero gli archetipi, non la carta.
- **Differenza** — quanti punti percentuali rende in più averla.
- **Arriva in Top 8** — la quota di iscrizioni con quella carta che finiscono nel
  taglio, con accanto la stessa quota su tutto il campo e le iscrizioni su cui
  poggia. Vedi *Come leggere il Top 8 %*: la soglia sotto cui un evento non ha un
  vero taglio vale anche qui.

**La differenza è quasi sempre positiva, e non è un segnale.** Dentro un archetipo,
chi gioca una carta diffusa è anche chi ha la lista più rifinita, quindi il
confronto non parte da zero. Va letto per quanto è grande rispetto alle altre
carte dello stesso archetipo, non per il fatto che ci sia. Per questo il numero
in cima non è colorato.

Le due percentuali di vittoria sono pesate per archetipo, e ogni archetipo è
prima smussato come tutto il resto del sito: senza il peso il confronto
misurerebbe quali archetipi giocano la carta invece della carta, e senza lo
smussamento due partite sfortunate di un mazzo isolato sposterebbero il totale.

Sotto, due grafici affiancati. Il primo è la **diffusione nel tempo**: la quota
di mazzi che la giocano, settimana per settimana — la risposta alla domanda che
la tabella non può dare, cioè se una carta sta entrando o uscendo dal formato.
Il secondo è il **prezzo giorno per giorno**. Su entrambi le date stanno sotto
l'asse e passando il mouse si legge il valore di un singolo punto.

Lo storico del prezzo **parte dal primo import**, non dall'uscita della carta:
prima non veniva registrato nulla, e disegnare quella parte della linea
significherebbe inventare prezzi. Finché c'è un solo giorno il grafico non
compare, perché un punto non è un andamento.

Poi la tabella, un archetipo per riga: quanto è diffusa (`Giocata in`), in quante
copie medie, la percentuale di vittoria dei mazzi che ce l'hanno (`Con`), quella
dei mazzi dello stesso archetipo che non ce l'hanno (`Senza`) e la `Differenza`.

La differenza di riga è colorata solo quando **entrambi** i gruppi hanno abbastanza
mazzi: un +40 contro l'unico mazzo dell'archetipo che l'ha lasciata fuori è un
fatto su quel mazzo, non sulla carta.

### Il prezzo

Accanto al nome della carta compare il prezzo di una copia, con il mercato da
cui viene e la data dell'ultimo aggiornamento. Entrambe le informazioni sono
parte del numero: un prezzo senza mercato e senza data non è un prezzo.

I prezzi arrivano da **TCGplayer**, quindi sono in dollari e riflettono il
mercato statunitense. In Europa i rapporti fra le carte sono simili ma i valori
assoluti no: servono a capire se una lista è cara o economica, non a fare la
spesa. Una carta senza prezzo è una carta che l'importazione non ha ancora
raggiunto, non una carta che non vale nulla.

Solo mazzo principale: tre copie in sideboard sono un piano contro un matchup,
non una scelta di costruzione, e mediare le due cose darebbe un numero di copie
che nessuna lista contiene.

## Decklist

La ricerca delle liste. Le altre pagine dicono *quanto* vince un mazzo; questa
serve quando la domanda è **com'è fatto**: si sceglie leader e base e si leggono
le liste che qualcuno ha davvero portato a un torneo, con chi le ha giocate,
dove e come è finita.

Leader e base si scelgono scrivendo, come nel resto del sito, e valgono solo
qui: non entrano nell'ambito che ti segue fra le pagine, perché "fammi vedere
questo leader" è una domanda che si fa una volta. Il resto dei filtri — set,
formato, paese, tipo, data, piazzamento — è quello di sempre, quindi mettendo
*Top 8* si ottengono solo le liste che hanno fatto il taglio.

Per ogni riga: il mazzo, il giocatore, il torneo con paese e data, il formato, il
piazzamento sul totale dei partecipanti e quante carte ha la lista. Cliccando sul
mazzo si apre la lista intera, con la curva dei costi e il costo in denaro.

**Compaiono solo le iscrizioni con una lista pubblicata.** Chi non l'ha resa
pubblica è comunque contato nel meta e nei tornei — lì è il numero *Mazzi
mancanti* — ma qui sarebbe una riga che non si può aprire.

Da telefono la tabella scorre in orizzontale: la colonna del mazzo resta ferma
sotto gli occhi e le altre si raggiungono trascinando.

## Scontri

La matrice completa: percentuale di match vinti dal mazzo in **riga** contro
quello in **colonna**. La colonna *Totale* è il rendimento complessivo di quella
riga.

Ogni direzione è contata a sé, quindi le due metà si rispecchiano: se A batte B
al 60%, B batte A al 40%. È il controllo più veloce per capire se una cella
poggia su qualcosa.

Sotto ogni percentuale il record: vittorie, sconfitte, pareggi. Le celle grigie
non hanno abbastanza match; la soglia è unica per tutta la griglia, altrimenti la
stessa coppia risulterebbe colorata da un lato e grigia dall'altro.

Righe e colonne seguono l'ordine della classifica, così le due pagine si leggono
allo stesso modo. La griglia scorre in entrambe le direzioni con intestazioni
fisse.

## Tornei

L'elenco degli eventi importati: data, tipo, formato, paese, giocatori, set e
**Mazzi mancanti** — quante iscrizioni non hanno una lista pubblicata. È il
termometro della qualità del dato di quell'evento: un torneo con molti mazzi
mancanti conta comunque nella presenza, ma dice poco sulle carte.

Aprendo un torneo: i dati dell'evento con il link a melee.gg, la **Classifica**
e una scheda per ogni round con tutti gli accoppiamenti. Da lì si arriva alla
lista di ogni giocatore, dove le carte sono raggruppate per tipo con la curva dei
costi.

Sulla lista compare anche il **Costo**: quanto costa possederla, leader e base
compresi, contando le carte non foil. Quando qualche copia non ha un prezzo il
totale lo dichiara — un totale a cui manca un terzo delle carte sembra
autorevole e non lo è. Valgono le avvertenze sul mercato dette in *Utilizzo
carta*.

## Giocatori

Lo storico personale. La lista si filtra **solo per nome**, di proposito: ogni
numero qui è un aggregato sulla carriera, e la scheda che si apre cliccando mostra
la carriera intera — filtrare la lista per set farebbe dire alle due pagine cose
diverse.

Nella scheda: tornei giocati, partite, percentuale di vittorie sulle partite,
miglior piazzamento e numero di top 8; poi la ripartizione per set e l'elenco
degli eventi con mazzo, piazzamento e record.

## Catalogo carte

Tutte le stampe, set per set, con ricerca per nome e filtro per tipo. Cliccando
una carta si apre a schermo intero; i leader e le basi hanno un retro, che si
mostra col pulsante apposito. Serve a controllare una stampa, non ci sono
statistiche.

## Sistema

Visibile solo a chi ha i permessi.

**Job.** Le esecuzioni delle importazioni, con stato, tentativo, durata ed
errore. Da qui si lancia a mano o si pianifica:

- *Import Melee* — scarica i tornei. Senza parametri prende ieri; si può dare un
  intervallo (max 120 giorni) o una lista di link melee.gg per rifare solo alcuni
  eventi. Quando un import fallisce su qualche evento, il risultato contiene già
  i link da rilanciare.
- *Import catalogo carte* — riscarica il catalogo da swu-db. Va rilanciato quando
  esce un set nuovo, o quando delle carte risultano senza immagine.
- *Import prezzi carte* — aggiorna i prezzi da TCGplayer. I prezzi si muovono
  ogni giorno, quindi ha senso pianificarlo invece di lanciarlo a mano. Prende
  solo i set già presenti nel catalogo: un set nuovo va prima importato con il
  job sopra.

**Pianificare.** La ricorrenza si sceglie con i pulsanti — ogni giorno, in giorni
scelti della settimana, una volta al mese, oppure a intervalli di ore — e sotto
compare la frase che descrive quando partirà. Non serve saper scrivere un'espressione
cron: quella resta visibile sotto la frase, per chi vuole controllarla, e la
scheda *Espressione* permette comunque di scriverne una a mano. Una espressione
scritta a mano non viene reinterpretata dai pulsanti.

Il **fuso orario** vuoto significa quello del server. Le pianificazioni già
create sono elencate sotto, ognuna con la sua frase e la prossima esecuzione.

I job in corso appaiono come notifiche che si aggiornano da sole.

**Utenti, Ruoli, Permessi.** Un utente ha un ruolo, un ruolo porta con sé una
lista di permessi. Per dare un accesso in più si modifica il ruolo, non l'utente.

Creando un utente **la password si lascia vuota**: la persona riceve una mail con
un link e la sceglie da sé, così nessuno amministra una password che non è la
propria. Il link vive tre giorni; scaduto, dalla pagina di modifica dell'utente
si manda un nuovo invito — e il link precedente smette di funzionare.

Finché non ha scelto la password, l'account esiste ma non entra. Chi ha perso la
propria la rifà da sé con *Password dimenticata?* nella pagina di accesso: quel
link vale un'ora e, una volta usato, chiude tutte le sessioni aperte.

---

## Se qualcosa sembra sbagliato

**Un mazzo compare due volte con basi diverse.** Non è un doppione: leader + base
sono l'archetipo, e lo stesso leader su due basi è due mazzi.

**Un leader o una carta senza immagine.** Il nome non ha trovato riscontro nel
catalogo — di solito perché swu-db lo scrive diversamente. Rilanciare *Import
catalogo carte* risolve i casi noti; se resta, va segnalato.

**Un archetipo che non conosci in fondo alla classifica.** Con una sola iscrizione
un mazzo entra comunque nella tabella. I numeri smussati e il grigio servono
proprio a impedirgli di sembrare più di quello che è.

**Le percentuali non tornano con quelle di un altro sito.** Controlla tre cose,
nell'ordine: il set, il formato, e se stai leggendo match o partite.

**Il prezzo di una carta non è quello che paghi tu.** È il mercato americano in
dollari, e la data accanto dice quando è stato letto. Serve a confrontare due
liste fra loro, non a preventivare un acquisto.

**Il link dell'invito non funziona più.** Vale tre giorni e si consuma al primo
uso; se ne è stato mandato un altro nel frattempo, il primo è già stato
annullato. Se ne chiede uno nuovo, non si recupera il vecchio.
