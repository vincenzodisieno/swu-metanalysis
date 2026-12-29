# Come sono calcolati i numeri

Il compagno di `guida-utente.md`. Quella dice **cosa** c'è in ogni pagina;
questa dice **da dove esce** ogni numero, e soprattutto perché è calcolato così
e non nel modo ovvio.

> **Anche questo file va tenuto aggiornato.** Se una formula cambia — un peso,
> una soglia, il modo in cui si media qualcosa — la modifica si chiude solo
> quando la sezione qui sotto dice ancora il vero.

Non serve sapere matematica per leggerlo. Dove compare una formula c'è sempre
prima la frase che la spiega, e le divisioni banali sono date per scontate: qui
stanno solo i conti in cui **c'è una scelta**, cioè quelli in cui due persone
oneste avrebbero potuto fare diversamente.

---

## Le tre regole che valgono ovunque

Prima di ogni formula ci sono tre convenzioni. Valgono in ogni pagina, e se non
le hai in testa metà dei numeri sembrano sbagliati.

**Un pareggio non sposta nessuna percentuale.** Ovunque si legga una percentuale
di vittoria, sotto c'è

```
game vinti / (game vinti + game persi)
```

Un match finito 1-1 entra quindi per quello che è successo: un game vinto e
uno perso. Un pareggio intenzionale, deciso prima di giocare, non entra affatto,
perché non dice niente né sul mazzo né su chi lo gioca. Le due regole provate
prima sbagliavano in due modi diversi: dividere per il totale dei match tratta
il pareggio come una sconfitta, e contarlo mezza vittoria tira verso il 50%
chiunque pareggi spesso, cioè abbassa proprio chi vince di più. Vale allo stesso
modo dove si contano i match interi: vinti diviso vinti più persi.

**Un pareggio intenzionale non è un match giocato.** Melee lo scrive come tre game
pareggiati, e nell'archivio sono quattro pareggi su dieci, quasi tutti negli ultimi
due turni. Non basta tenerlo fuori dalla percentuale: il numero di match dice quanto
fidarsi di quella percentuale, decide quali righe sono grigie e quanto si accende un
colore, e contarci scontri mai avvenuti farebbe sembrare più solido un dato che non lo
è. Quindi, ovunque ci sia una statistica, un match conta se almeno un game è stato
vinto.

Il pareggio non sparisce: resta nel risultato di un giocatore a un torneo e nella
stagione di un organizzatore, dove vale il suo punto.

**I bye non contano.** Un turno senza avversario è una proprietà del tabellone,
non del mazzo. Un mazzo che ne ha pescati due si porterebbe dietro due vittorie
gratis in ogni percentuale. Nel *record* di un singolo torneo invece il bye c'è,
come vittoria, perché lì dà i suoi tre punti.

**Ogni numero vive dentro l'ambito.** Set, formato, paese, tipo, data,
piazzamento: cambiarli non filtra una tabella già calcolata, la ricalcola da
capo. Anche le soglie e le medie di riferimento si spostano — è il punto, e
torna più volte qui sotto.

---

## Match o game?

Sono due misure diverse e la differenza è concreta.

- Un **match** è lo scontro intero fra due giocatori: si vince o si perde (o si
  pareggia). È l'unità con cui si costruisce una classifica di torneo.
- Un **game** è una singola partita dentro il match. Un 2-1 sono tre game.

**Le percentuali sono sui game, i risultati in match.** Un torneo si conta in
match, perché sono quelli a dare tre punti o uno: per questo il record accanto a
un giocatore o a un mazzo è scritto in match. Ma se la domanda è *quanto è forte*,
il game dice di più: un 2-0 e un 2-1 sono lo stesso match vinto e non lo stesso
scontro, e di game ce ne sono più del doppio.

Non è solo un ragionamento: abbiamo provato a prevedere i risultati di una parte
dell'archivio con l'altra parte. Per i giocatori i game prevedono meglio; per
i mazzi le due misure valgono uguale, e allora tanto vale usare la stessa ovunque.

C'è una cautela. I game di uno stesso match condividono giocatori, liste e
giornata, quindi tre game dello stesso match dicono meno di tre game di
match diversi. Lo abbiamo misurato: i risultati di un mazzo oscillano 1,15 volte
quello che farebbero game del tutto indipendenti. Quando il sito pesa una
percentuale per la quantità di dati che ha sotto, divide quindi i game per
quel numero.

La percentuale **sui match** c'è ancora dove serve: la colonna *Match %*, il numero
da scegliere negli *Scontri*, *Esplora i dati*. In *Prepara un torneo* le vittorie
in una giornata si contano a turni, e un turno è al meglio di tre: da una
percentuale `p` sui game si passa a quella sul match con `p² × (3 − 2p)`. Chi
vince il 55% dei game vince circa il 57% dei turni.

---

## Lo smussamento: il conto più importante del sito

È il meccanismo che compare più spesso e quello che più spesso sorprende. Se
leggi una sola sezione, leggi questa.

### Il problema

Un mazzo portato a un torneo, che ha vinto due match su due, ha una percentuale
di vittoria del 100%. Un altro con 400 match ha vinto il 54% dei game. Ordinando per
percentuale, il primo sta sopra il secondo. È chiaramente sbagliato, ma
*perché* è sbagliato non è chiaro: il 100% è un conto giusto, nessuno ha fatto
errori di aritmetica.

È sbagliato perché la domanda non è "quanti match ha vinto", è "quanto è forte".
E su due match non c'è abbastanza informazione per rispondere.

### La risposta ovvia, e perché non basta

La risposta istintiva è mettere una soglia: sotto un certo numero di match, il
mazzo non si mostra. Ma quale numero? Sotto i 20 match sparirebbe metà tabella
in un set appena uscito, e non basterebbe a nulla dopo tre mesi di tornei. E
comunque una soglia butta via informazione: due match su due dicono *qualcosa*,
solo non abbastanza.

### Cosa facciamo invece

Ogni percentuale calcolata su pochi dati viene **tirata verso la media del
campo**, e tanto più forte quanto meno dati ci sono. Il mazzo con due match
finisce quasi esattamente sulla media; quello con 400 match non si sposta di
niente. Fra i due c'è una scala continua, non un gradino.

In pratica è come se, prima di guardare il record vero del mazzo, gli
attribuissimo un certo numero di match immaginari giocati esattamente alla media
del campo:

```
percentuale smussata =
    (successi veri + match immaginari × media del campo)
    ────────────────────────────────────────────────────
    (match veri     + match immaginari)
```

Con pochi match veri, i match immaginari dominano e il risultato è quasi la
media. Con tanti match veri, i match immaginari diventano irrilevanti.

### Quanti match immaginari?

Questa è la parte che non abbiamo scelto a mano, ed è il motivo per cui vale la
pena spiegarla.

La domanda "quanto devo diffidare di un 30% su dieci match" non ha risposta
dentro la riga di quel mazzo. Ce l'ha invece **nella distanza fra tutti gli
altri mazzi**. Il ragionamento è questo:

- guardiamo quanto sono diverse fra loro le percentuali di tutti gli archetipi;
- una parte di quella diversità è vera — i mazzi sono davvero diversi;
- un'altra parte è solo campionamento: anche mazzi identici, giocando un numero
  finito di match, uscirebbero con percentuali diverse;
- il secondo pezzo si sa calcolare a partire da quanti match ha giocato
  ciascuno. Togliendolo dal totale resta il primo.

Se dopo aver tolto il rumore i mazzi risultano **molto simili fra loro**, allora
le differenze che vedi sono quasi tutte fortuna: il numero di match immaginari
sale, e la colonna si appiattisce sulla media. Se i mazzi risultano **davvero
diversi**, le differenze vanno prese sul serio: i match immaginari scendono
quasi a zero, e le percentuali restano quasi grezze.

Il risultato: **la forza dello smussamento si adatta ai dati che hai a
schermo**. Mettendo il filtro Top 8 il campione si assottiglia e lo smussamento
diventa più aggressivo da solo, senza che nessuno debba ritoccare una costante.

### Due protezioni

Due casi limite ci hanno costretti ad aggiungere altrettanti paletti, e
raccontarli spiega meglio della formula:

1. **Il campo si legge solo sulle righe leggibili.** Un formato ha centinaia di
   archetipi che qualcuno ha portato una volta sola. Le loro percentuali sono
   puro rumore; contandole, la stima concludeva che *tutta* la differenza fra i
   mazzi fosse fortuna, e schiacciava sulla media anche il mazzo con
   quattrocento iscrizioni. Quindi la larghezza del campo si misura sulle sole
   righe che poggiano su abbastanza dati, e quante bastino lo si decide **contando i match,
   non i game**. Un 2-0 dura due game e un 2-1 tre: con una soglia nel mezzo si leggevano i
   match combattuti e si scartavano quelli netti, cioè proprio le differenze che si stavano
   cercando. In un set appena uscito, dove tante coppie di mazzi si sono incontrate una volta
   sola, tutti gli scontri attesi finivano appiattiti sul record del mazzo.
2. **Il campo non può contare più della riga meglio documentata.** I match
   immaginari non superano mai il numero di match del mazzo più giocato: oltre
   quel punto lo smussamento smetterebbe di essere una correzione e diventerebbe
   la risposta.

### Perché la media del campo è il 50% (e quando non lo è)

Sulle vittorie funziona una simmetria comoda: ogni match è registrato **due
volte**, una per lato. Il game vinto da un mazzo è perso da un altro, quindi la
media di tutto il campo è il 50% per costruzione. Tirare verso il 50% non è
un'assunzione, è un fatto.

Per il **Taglio** questa simmetria non esiste, e non esiste nemmeno un'unica
media del campo: un mazzo portato soprattutto in tornei piccoli, dove il taglio
è largo, ha per forza una quota più alta di uno portato ai Regional. Tirare verso
il 50% avrebbe promosso ogni mazzo che non ha mai tagliato, e tirare verso la
media del campo avrebbe premiato chi gioca nei tornei piccoli. Quindi ogni mazzo
è tirato verso **il proprio atteso**, cioè quanto avrebbe passato il taglio un
mazzo qualsiasi negli stessi tornei; la forza la dà, come sempre, quanto i mazzi
si discostano davvero dal proprio atteso.

### Dove lo vedi

- **Vittorie %** nella classifica (sotto c'è sempre la grezza).
- **Taglio** nella classifica, nei giocatori, nella pagina della carta, in *Andamento* e in *Esplora i dati*.
- **Percentuale di vittorie** in *Andamento*, settimana per settimana.
- **Vittorie %** in *Esplora i dati*, riga per riga e casella per casella.
- **Attesa** negli *Scontri*.
- **Vittorie senza** nella pagina di una carta, archetipo per archetipo.
- Le due liste di carte in *Panoramica*.

---

## Quando un numero diventa grigio

Lo smussamento aggiusta il numero; il grigio dice *non fidartene comunque*.
Sono due strumenti diversi per lo stesso problema.

La soglia sotto cui una cella resta grigia non è mai un numero scritto nel
codice: è la **radice quadrata della media del campione a schermo**.

Il motivo è che l'errore su una percentuale non cala in proporzione ai dati, ma
alla loro radice quadrata: per dimezzare l'incertezza servono quattro volte i
dati. La radice è quindi la scala naturale in cui misurare "quanto è tanto".

E, di nuovo, si legge dai dati a schermo: in un set appena uscito la soglia è
bassa perché tutto il campo è sottile, dopo tre mesi si alza da sola. Con il
filtro Top 8 attivo il campione crolla, e una soglia fissa avrebbe fatto
diventare grigia tutta la pagina insieme.

---

## Quota di meta

La più semplice delle percentuali, ma il denominatore va detto. Risponde a *quanti
l'hanno portato*, e si usa dove la domanda è quella: una singola settimana,
l'andamento nel tempo, la sala di un torneo. Per dire quanto conta un mazzo **adesso**
il sito usa ovunque la rilevanza, che è qui sotto.

```
quota di meta = iscrizioni dell'archetipo / iscrizioni totali nell'ambito
```

Si conta in **iscrizioni**, non in match: la domanda è "quanta parte del campo
era questo mazzo", e la parte del campo si misura in persone che l'hanno
portato. Contarlo in match darebbe più peso a chi è arrivato in fondo, cioè
risponderebbe a un'altra domanda.

In *Andamento* il denominatore è **quello del periodo**, non
dell'intervallo intero: altrimenti, mentre la partecipazione ai tornei cresce,
la quota di ogni mazzo sembrerebbe salire senza che sia cambiato niente.

---

## La rilevanza e le vittorie sul meta

La classifica è ordinata per **Rilevanza %**. Accanto c'è **Vittorie sul meta
%**, che usa la rilevanza come peso. Nessuna delle due ha costanti decise a mano.

Sono due risposte a due domande diverse, e restano separate. La rilevanza dice
**cosa si incontrerà**: le percentuali di vittoria stanno quasi tutte in una
fascia stretta intorno al 50%, quindi resta vicina alla quota. Le vittorie sul
meta dicono **cosa vince**, e si leggono ordinando per quella colonna.

Un punteggio unico che tenesse insieme le due cose (quota per punti sopra il
50%) è stato provato e tolto: un mazzo giocato ovunque al 49% finiva in fondo,
uno raro che vince non compariva, e non era chiaro a quale domanda rispondesse
l'ordine.

### Rilevanza

```
Rilevanza = (quota recente × Vittorie %) / Σ (quota recente × Vittorie %)
```

La **quota recente** è la quota di meta in cui ogni lista pesa la metà per ogni
settimana che la separa dall'ultima dell'ambito: una di questa settimana conta uno,
una della scorsa mezzo, una di due settimane fa un quarto. Il dimezzamento non è
scelto a occhio: su sette set passati è quello che prevedeva meglio la settimana
dopo. Prolungare la tendenza non aggiungeva niente.

La somma è su tutti i mazzi dell'ambito, quindi la rilevanza somma a cento come
la quota. Risponde a **"per quale parte del campo devo prepararmi"**: un mazzo
conta per quanto spesso lo si incontra e per quanto spesso vince quando lo si
incontra. Un mazzo fortissimo che quasi nessuno gioca resta sotto un mazzo buono
che gioca metà sala, perché chi si prepara a un torneo deve prepararsi al
secondo.

- Si legge **contro la Meta %**: sopra la quota vuol dire che il mazzo sta
  crescendo, o che vince più della media del campo; sotto il contrario.
- Le **Vittorie %** sono quelle **smussate**, mai le grezze: con le grezze un
  mazzo portato una volta e finito 3-0 peserebbe quanto uno portato due volte e
  finito in pari.

### Vittorie sul meta

La media dei matchup di un mazzo, ognuno pesato con la rilevanza
dell'avversario:

```
Vittorie sul meta(A) = Σ su ogni B di  Rilevanza(B) × matchup(A contro B)  / 100
```

È la percentuale di vittorie che il mazzo farebbe contro il campo **come pesa**,
invece che contro gli avversari che ha incontrato per caso. Si legge **contro le
Vittorie % dello stesso mazzo**: più alta vuol dire che batte proprio i mazzi che
contano, più bassa che il suo record è fatto contro avversari poco giocati o
deboli.

Un matchup grezzo non si può usare così com'è: la maggior parte delle celle
della matrice si regge su due o tre match, e un 2-0 contro il mazzo più giocato
entrerebbe come 100% con il peso più grande della somma. Quindi:

- `matchup(A contro B)` è le **Vittorie % smussate di A più lo scarto del
  matchup dal record di A**, e lo scarto è ridotto in proporzione ai game:
  `n / (n + k)`, dove `n` sono i game fra A e B.
- `k` si stima dai dati come lo smussamento delle vittorie, ma sugli scarti:
  quanto i matchup si allontanano davvero dal record del loro mazzo, tolto
  quello che farebbe il caso da solo. Più i matchup sono polarizzati, più `k` è
  piccolo.
- Un avversario **mai incontrato** ha scarto zero: conta come le Vittorie % di
  A. Dove non c'è prova che vada meglio o peggio, si legge che fa quello che fa
  di solito.
- Lo scarto si somma alle vittorie **già smussate** invece di smussare ogni
  matchup verso di esse: altrimenti i match del mazzo verrebbero contati due
  volte, e un mazzo che vince allo stesso modo contro tutti finirebbe sopra le
  sue stesse vittorie solo perché ha incontrato i mazzi che pesano di più. Con
  questa forma, un mazzo i cui matchup sono tutti uguali al suo record ha
  vittorie sul meta identiche alle sue vittorie.
- Il **mirror** è un matchup come gli altri, ed è al 50% per costruzione: è un
  avversario che si incontra davvero.

La versione **grezza**, che si legge passando sopra al numero, è la formula senza smussamento e solo sugli
avversari incontrati: `Σ Rilevanza(B) × matchup grezzo / Σ Rilevanza(B)`. Su un
mazzo con pochi match si allontana molto dalla smussata, ed è il motivo per cui
non la si usa per leggere la classifica.

Con il filtro *Su quali mazzi* il campo che pesa è quello filtrato: gli
avversari hanno la rilevanza che hanno fra i mazzi del filtro, e chi ne è fuori
non pesa.

### Intervalli e fasce

La percentuale smussata è la media di una distribuzione Beta: i game del mazzo
(divise per 1,15, vedi sopra) più quelle fittizie del prior. L'intervallo al 95% si
legge dalla stessa distribuzione (media ± 1,96 deviazioni standard), quindi un mazzo
con pochi match ha l'ampiezza del prior, non quella dei suoi tre match.

Per le vittorie sul meta si usa la stessa ampiezza, spostata dove i matchup
portano il numero: i matchup pesati spostano la percentuale, non le prove che ci
stanno sotto, che restano i game del mazzo.

La fascia è un'etichetta su questo intervallo, con una regola sola:

```
sopra il campo   se il limite basso supera il 50%
sotto il campo   se il limite alto resta sotto il 50%
in linea         negli altri casi
campione insufficiente   se i match sono meno della soglia dei numeri grigi
```

Non è una tier list relativa: non riempie fasce per forza, e dice «meglio del
caso», non «meglio degli altri».

### Contro un campo scelto

La pagina *Prepara un torneo* usa la formula delle vittorie sul meta con pesi
scelti da chi legge invece della rilevanza:

```
Contro il campo(A) = Vittorie %(A) + Σ su ogni B di  quota(B) × scarto(A contro B) / 100
```

dove `scarto(A contro B)` è lo stesso scarto smussato del matchup dal record di
A, e un avversario mai incontrato ha scarto zero. Le quote dei mazzi nominati
sono percentuali del campo; il resto del campo, se è tenuto, si divide quello che
avanza in proporzione alla rilevanza. Se le quote nominate superano cento, o il
resto è tolto, tutto viene riscalato a cento. Matchup, smussamento e percentuali
di partenza restano quelli dell'ambito: cambia solo quanto pesa ogni avversario.

### Cosa non entra

Il **Taglio** è informativo e ordinabile, ma non entra in nessuna delle due:
dipende troppo da quali eventi un mazzo è stato portato, ed è la colonna che il
filtro *Piazzamento* rende priva di senso.

---

## Il Taglio

Delle iscrizioni di quel mazzo, quante hanno **passato il primo taglio** del loro
torneo. Il taglio è quello che ogni torneo ha avuto davvero, letto dai suoi turni:

- **il day 2** nei tornei di due giorni: il primo turno in cui i giocatori
  accoppiati si riducono almeno della metà rispetto al turno prima. I turni
  svizzeri perdono giocatori pochi alla volta, per i ritiri; solo un taglio
  dimezza la sala. Il numero di turni del day 1 dichiarato nella struttura non
  si usa, perché a volte è sbagliato;
- **la top cut** negli altri: il tabellone a eliminazione riconosciuto dalla sua
  forma (una sfida, poi due, poi quattro, ognuna fra vincitori della
  precedente), perché melee spesso chiama quei turni come quelli svizzeri. Se il
  tabellone comincia prima del primo dimezzamento, come in un torneo da 12
  persone con top 8, vale il tabellone;
- **la top dichiarata** nella struttura, solo se nei turni non c'è nessun taglio,
  come quando gli abbinamenti della fase finale non sono stati pubblicati.

Chi l'ha passato si riconosce dalla classifica finale, che mette tutti quelli
del taglio sopra tutti gli altri. Il taglio si misura all'import e si salva col
torneo.

Contano solo i tornei finiti, con un taglio che lascia fuori almeno metà della
sala, e le iscrizioni con una posizione in classifica. In un torneo da 12 persone
con top 8 passare il taglio è la norma, e contarlo direbbe a quali eventi è stato
portato il mazzo, non quanto è buono.

**Il metro non è né il 50% né il 100%: è l'atteso.** Per ogni iscrizione è
`posti nel taglio / iscritti`, la probabilità di passarlo per un mazzo scelto a
caso; sommato sulle iscrizioni del mazzo dà quante ne sarebbero dovute passare.
Sul campo intero l'atteso e la quota vera coincidono per costruzione, perché in
ogni torneo passano esattamente i posti del taglio.

La quota è smussata verso il proprio atteso (vedi sopra). Il numero grande è
**quota smussata diviso atteso**, scritto come `1,5×`: 1× è quello che farebbe un
mazzo qualsiasi negli stessi tornei, e a parità di quota vale di più quella
ottenuta nei tornei dove il taglio era più stretto. È anche il numero per cui la
colonna si ordina: fino alla 1.28.0 il numero grande era la quota e l'ordine
seguiva il rapporto, che non si vedeva, e la colonna ordinata sembrava in
disordine. Sotto ci sono la quota con l'atteso, la grezza e il numero di
iscrizioni su cui poggia.

> Col filtro **Piazzamento** attivo questa colonna perde significato: quel
> filtro tiene solo le iscrizioni che hanno tagliato, quindi numeratore e
> denominatore coincidono.

---

## La matrice degli scontri

Ogni match è salvato **due volte**, una per lato, con una delle due righe
marcata come originale. Serve a due cose diverse:

- quando si contano **iscrizioni o eventi** si legge una riga sola, altrimenti
  ogni torneo varrebbe il doppio;
- quando si guarda **il punto di vista di un mazzo** si leggono tutte e due, e
  questo è esattamente ciò che una matrice vuole: la riga è il mazzo giocato, la
  colonna quello affrontato.

Da qui la proprietà che rende la matrice controllabile a occhio: **le due metà
si rispecchiano**. Se A batte B al 60%, la cella di B contro A dice 40%. Se non
tornano, è la cella a essere sospetta, non il lettore.

La casella mostra di partenza i **game vinti così come sono registrati**, perché chi si
prepara deve vedere contro chi perde davvero. Sopra la tabella si possono scegliere i
match vinti e l'**attesa**, che è lo stesso `matchup(A contro B)` delle vittorie sul
meta: il rendimento smussato del mazzo in riga più lo scarto dello scontro diretto, ridotto
in proporzione ai game su cui si regge. Un 2-0 sposta quindi l'attesa di poco, e un
avversario mai incontrato la lascia al rendimento solito del mazzo. È il numero giusto per
stimare un torneo intero, ma con pochi match fa sembrare quasi pari anche uno scontro perso:
per questo non è quello di partenza.

Il **colore segue il numero scritto nella casella**. Per i dati registrati la sua forza
cresce con i match giocati, fino a una soglia oltre la quale è pieno: senza questo freno le
caselle più accese della matrice sarebbero quelle con due match. L'attesa il freno ce l'ha
già dentro, e si colora per quello che è.

Nella vista *Un mazzo* e nella scheda di un mazzo la stessa informazione compare come
**elenco**. I migliori e i peggiori sono ordinati per percentuale registrata, ma prima
vengono gli scontri giocati abbastanza da contare: altrimenti un 2-0 contro un mazzo di
frontiera starebbe sopra ogni matchup su cui si può davvero decidere qualcosa.

---

## La sala di un torneo

La vista *Meta* di un torneo risponde a «in cosa era diversa questa sala». Serve un
termine di paragone, e poi una regola per non chiamare diverso quello che è solo caso.

**Il paragone è il suo momento.** Gli altri tornei dello stesso set e formato, fino alla
domenica di quel fine settimana, senza il torneo stesso; le settimane contano come nella
rilevanza, la metà per ognuna che passa. Non dipende dai filtri aperti altrove, e non
cambia con il tempo: quello che si è giocato dopo non può rendere strana una sala di
prima.

**Si segnala solo quello che il caso non spiega.** Si parte dalla quota che il mazzo aveva
nel campo e ci si chiede quante persone l'avrebbero portato in una sala di quella
grandezza se fosse stata pescata da lì. Se il numero visto, o uno più estremo, capitava
meno di una volta su cento, il mazzo entra fra i *più* o i *meno portati del previsto*. Fra i
primi servono almeno due persone: una sola è una persona, non una tendenza. Il conto
tiene presente che anche la quota di partenza è incerta quando nel campo ci sono poche
liste (è una distribuzione beta-binomiale).

Un esempio: in una sala da dodici un mazzo che ha poco più dell'8% del campo è atteso una
volta. Vederlo una volta è esattamente il previsto, non vederlo capita più di una volta su
tre: nessuna delle due cose si segnala.

---

## Esplora i dati

Ogni casella raccoglie le liste che hanno tutte e due le cose scelte per righe e
colonne, e ci calcola le stesse misure del resto del sito. Due scelte non sono ovvie.

**Verso cosa si smussa.** Una riga si avvicina alla media del campo, come nella
classifica. Una casella invece si avvicina **alla sua riga**: la domanda di una
tabella incrociata è se un leader rende diversamente *qui*, quindi finché non ci sono
prove una casella ripete il totale della sua riga, e quando se ne allontana vuol dire
qualcosa. Avvicinandola al 50%, un mazzo forte sembrerebbe andare male ovunque sia
stato giocato poco.

**Di cosa è quota la quota.** Senza colonne è la fetta di liste su tutto l'ambito. Con
le colonne è la fetta **dentro la colonna**: sotto un paese, le liste di quel paese.
Altrimenti ogni numero racconterebbe quanto è grande il paese, non cosa ci si gioca.

---

## Il controllo di una lista

*Controlla una lista* non dà un voto alla lista: non esistono abbastanza game
giocati con quelle esatte sessanta carte per darne uno. Mette insieme quattro letture
che si possono verificare.

- **Contro il campo** e **posizione** sono dell'archetipo: le vittorie sul meta con il
  loro intervallo. La frase in cima segue l'intervallo, non il numero: *è un buon
  momento per portarlo* solo se sta tutto sopra il 50%.
- **I pilastri presenti** dicono quanto quei risultati parlano di questa lista: più ne
  mancano, meno il rendimento dell'archetipo è il suo.
- **Le liste quasi uguali** hanno almeno nove carte su dieci in comune con quella
  incollata, e la loro percentuale è grezza, perché è il risultato di quelle liste e
  non una stima.
- **I cambi** sono tanti dentro quanti fuori. Entrano prima i pilastri che mancano,
  poi le carte il cui vantaggio resta positivo **anche tolta la sua incertezza**; esce
  quello che rende meno. Quando nessuna carta passa questa regola la pagina dice che
  non c'è niente da cambiare, invece di riempire l'elenco.

---

## Le carte

Due pagine speculari. La vista *Carte* di un mazzo parte dal mazzo e chiede quali
carte meritano lo slot; la pagina di una carta parte dalla carta e chiede chi la
gioca. La matematica sotto è la stessa.

### Con e senza

Il confronto che conta è fra i mazzi dello **stesso archetipo** che giocano la
carta e quelli che l'hanno lasciata fuori. Non contro la media di tutto il
campo: quello misurerebbe quali archetipi giocano la carta, non la carta.

Contro la sola media dell'archetipo non funzionerebbe neanche, perché i mazzi
che giocano la carta **fanno parte** di quella media: una carta che giocano
tutti sembrerebbe sempre non fare niente.

Un trattino nella colonna *Senza* significa che la giocano tutti, e non c'è
alcun gruppo di controllo.

### Perché le percentuali sono pesate, e prima smussate

Nel riepilogo della pagina di una carta la percentuale "senza" non è la media delle
percentuali dei singoli archetipi. Sono due correzioni sovrapposte, e sono state
trovate a forza di sbagliare:

1. **Prima si smussa ogni archetipo**, come tutto il resto del sito. Quasi ogni
   archetipo ha uno o due mazzi che la carta l'hanno lasciata fuori, e un mazzo
   che ha fatto 0-2 contribuisce uno 0% con la stessa forza con cui un mazzo da
   quaranta game contribuisce un 51%.
2. **Poi si pesa sul numero di game della carta stessa.** Senza il peso, la
   risposta dipenderebbe da quali archetipi esistono invece che dalla carta.

Senza la prima correzione una carta diffusa risultava rendere decine di punti in
più — un numero che non voleva dire niente.

### La differenza è quasi sempre positiva, e non è un segnale

Dentro un archetipo, chi gioca una carta diffusa è anche chi ha la lista più
rifinita. Il confronto non parte da zero: lo zero non è il punto neutro. Va
letta **quanto è grande rispetto alle altre carte dello stesso archetipo**, non
per il fatto che ci sia. Per questo il numero in cima alla pagina non è colorato.

In *Panoramica*, per lo stesso motivo, la lista delle carte che rendono di più
ordina per differenza ma richiede prima un numero minimo di liste — soglia
ricavata dai dati a schermo, come tutte le altre.

### Copie

Le colonne sono separate per **numero di copie** e per zona (mazzo principale e
sideboard): una carta in tre copie e la stessa in una sono due scelte diverse, e
sommarle nasconde esattamente il confronto che si sta cercando.

Nelle pagine di riepilogo si conta **solo il mazzo principale**: tre copie in
sideboard sono un piano contro un matchup, non una scelta di costruzione, e
mediare le due cose darebbe un numero di copie che nessuna lista contiene.

### La lista consigliata, contro i mazzi che contano

I posti che i pilastri lasciano liberi vanno alle carte con il **vantaggio** più alto: la
percentuale delle liste che la giocano meno quella delle liste che non la giocano, tolta
l'incertezza del campione. Quel vantaggio nasce da tutti i game messi insieme, e una carta
può doverlo ai mazzi che non incontra più nessuno.

Per questo si rilegge **un avversario alla volta**, per tutti i mazzi con almeno l'1% di
rilevanza:

```
spostamento = Σ su ogni avversario di  peso × fiducia × (vantaggio contro di lui − vantaggio in generale)
```

- Il **peso** è la rilevanza dell'avversario. Se l'archetipo ci perde aumenta: metà in più
  ogni dieci punti sotto il 50%, quindi uno scontro al 40% conta una volta e mezza. Qui si
  guarda la percentuale registrata, come nella pagina *Scontri*.
- La **fiducia** va da zero a uno e dipende dai game che la carta ha contro quel mazzo, con
  e senza. Il metro è quanto le carte cambiano davvero da un avversario all'altro:
  **due punti**.

**Perché così poca fiducia.** L'abbiamo misurato dividendo in due le liste di ogni archetipo
e cercando nella seconda metà le differenze viste nella prima. Una carta che contro un certo
mazzo sembrava valere venti punti in più, nelle settimane dopo ne valeva meno di uno: con
poche decine di game quasi tutto è fortuna. Fidandosi di più, le liste costruite sulle prime
settimane di un set non andavano meglio in quelle dopo, e contro i mazzi scomodi andavano
peggio. Quindi lo spostamento decide fra carte quasi pari, e non ribalta l'ordine.

I pilastri e il numero di copie non cambiano: seguono le stesse regole di prima.

---

## Andamento

Le stesse voci della classifica, tagliate in periodi.

**Un punto è una settimana intera**, dal lunedì alla domenica — non un giorno.
L'etichetta ne scrive l'intervallo proprio per questo: scritta come data singola
veniva letta come "l'ultimo giorno in cui il mazzo è stato visto", e un mazzo
giocato il venerdì e il sabato sembrava fermo al lunedì precedente.

La **quota di meta** ha come denominatore le iscrizioni di quella settimana (vedi
sopra).

La **percentuale di vittorie è smussata**, come nella classifica. Un periodo è
una frazione dei dati che l'intervallo intero contiene, quindi quasi ogni
settimana starebbe sotto qualunque soglia onesta per leggere una percentuale
grezza: lasciando fuori quelle, i grafici restavano quasi vuoti. La popolazione verso cui
si tira è **l'insieme di tutte le coppie archetipo-settimana** del report, la cui
media è ancora il 50% per la stessa simmetria di prima. La grezza compare
passando sopra al punto.

**Un buco nella linea è un'assenza, non uno zero.** La linea si interrompe
invece di tuffarsi sul fondo e risalire, che racconterebbe un crollo mai
avvenuto. Una settimana isolata fra due assenze si disegna come un punto solo.

Nel grafico grande i mazzi stanno **sulla stessa scala**, così una salita ripida
significa un movimento grande e non un asse stretto. Le linee piccole dell'elenco
hanno invece ciascuna la propria, perché servono a riconoscere la forma: la
grandezza del movimento è il numero accanto, lo **Scarto** in punti.

### Chi si muove (Panoramica)

Confronta la **media delle ultime due settimane concluse** con quella delle due
precedenti.

Non settimana contro settimana: così un archetipo i cui giocatori hanno saltato
un fine settimana risultava crollato, e uno che aveva preso un evento grosso
risultava esploso. Su una finestra di due settimane per parte, un movimento deve
reggere due fine settimana prima di comparire.

**La settimana in corso è esclusa del tutto.** Contiene solo quello che è stato
importato finora — spesso un solo negozio di martedì — e paragonata a una
settimana intera fa sembrare in discesa tutto il campo insieme.

Un archetipo assente da una delle due metà viene saltato, non contato come zero:
affacciarsi per la prima volta non è una salita, è un mazzo senza storia con cui
confrontarsi. Ed è richiesta una quota minima, altrimenti in cima ci sarebbero
sempre i mazzi passati da una iscrizione a due — in percentuale il movimento più
grande possibile, in ogni altro senso il più piccolo.

---

## I prezzi

I prezzi arrivano da due mercati che non si mescolano mai: Cardmarket, europeo e in
euro, e TCGplayer, americano e in dollari. Il sito mostra quello scelto da chi legge,
**nella sua valuta**, al cambio ufficiale del giorno.

**Il cambio è sempre quello di oggi, anche per i punti vecchi del grafico.**
Convertire ogni giorno al proprio cambio mescolerebbe due movimenti in una
linea: quello della carta e quello della moneta. Con un cambio solo, la linea
racconta la carta.

Lo storico **parte dal primo import**, non dall'uscita della carta: prima non
veniva registrato nulla, e disegnare quel pezzo di linea sarebbe inventare
prezzi.

### Prezzi in movimento (Panoramica)

Confronta la prima e l'ultima rilevazione dentro una finestra di due settimane,
e mostra le variazioni più grandi in entrambe le direzioni. Tre filtri, tutti
per lo stesso motivo — evitare che la lista sia fatta solo di artefatti:

1. **Solo carte che qualcuno ha davvero registrato in una lista.** Il listino
   riprezza migliaia di pezzi di cartone a settimana, e uno sbalzo su una carta
   che nessuno gioca non è una notizia sul meta.
2. **Un prezzo minimo di partenza.** Una carta che passa da dieci a venticinque
   centesimi è il movimento più grande della tabella in percentuale e il più
   piccolo in denaro: l'arrotondamento a un centesimo, su valori così bassi, è
   già una percentuale a due cifre.
3. **Un tetto a quanto un prezzo può muoversi ed essere ancora un prezzo.**
   Oltre un fattore quattro in su o in giù non è il mercato, è l'import: il
   negozio appende più prodotti alla stessa carta, e una giornata in cui la
   ricerca aggancia la stampa serializzata riporta una comune a quaranta euro e
   poi di nuovo giù. Lasciate dentro, quelle righe sono *tutta* la lista — sono
   i movimenti più grandi per costruzione — e il lettore si sente dire che una
   comune si è quintuplicata. Un rialzo vero dopo un risultato o uno spoiler sta
   comodamente dentro questa banda.

---

## Cosa non facciamo, di proposito

Vale la pena dirlo, perché sono le cose che ci si aspetta di trovare.

**Non mediamo due set o due formati insieme.** Un ambito che ne contiene due
descrive un meta che nessuno ha giocato, e dal numero non si capisce quale dei
due si sta guardando. Per questo i filtri sono a valore singolo.

**Non correggiamo per la forza degli avversari.** Un mazzo che ha incontrato
solo il tavolo alto ha un compito più difficile di uno che ha incontrato il
fondo classifica, e nessuna delle percentuali qui lo tiene in conto.
Correggerlo richiede assunzioni che non si vedono nel numero finale, e un
numero che nessuno può verificare è peggio di un numero limitato.

**Non nascondiamo i mazzi con pochi dati.** Entrano tutti nella tabella. Lo
smussamento e il grigio servono esattamente a impedire loro di sembrare più di
quello che sono, e toglierli del tutto significherebbe non poter mai vedere un
mazzo nuovo il fine settimana in cui esce.

**Non deriviamo l'archetipo da nulla che non sia leader e base.** Nessuna
classificazione per lista, nessun raggruppamento per "stile". Le due carte sono
un dato di fatto registrato; tutto il resto sarebbe un'opinione che poi
comparirebbe come colonna.
