# Guida a metanalysis

Come si legge ogni pagina e cosa significano i numeri.

> **Questo file va tenuto aggiornato.** È la fonte della guida che viene
> distribuita a chi usa il software. Ogni modifica che cambia una pagina — una
> colonna nuova, una soglia diversa, un filtro tolto, una formula rivista — si
> chiude solo quando la sezione corrispondente qui sotto dice ancora il vero.
> La regola è scritta anche in `CLAUDE.md`.

Questa guida dice **cosa** c'è in ogni pagina. Chi vuole sapere **da dove esce**
un numero — come si costruisce la rilevanza, perché una percentuale su pochi dati
non è quella che verrebbe facendo la divisione, cosa rende una cella grigia —
trova tutto in [`guida-calcoli.md`](guida-calcoli.md).

---

## Cos'è

metanalysis raccoglie i risultati dei tornei di Star Wars: Unlimited da
swu-competitivehub e melee.gg, li incrocia con il catalogo carte ufficiale e
dice quali mazzi contano nel meta, quanto vincono e contro chi.

I dati arrivano da soli: un job pianificato scarica ogni giorno i tornei del
giorno prima. Non c'è niente da inserire a mano.

## Non serve entrare

Il sito **si legge senza account**. Meta, classifica, andamento nel tempo,
rendimento delle carte, scontri, decklist, tornei, giocatori, catalogo, notizie
e novità: si aprono tutti, si filtrano tutti, e non c'è nessuna schermata di
accesso in mezzo. Il link che ti manda un amico si apre e basta.

L'account serve per le poche cose che il sito deve **scriversi da qualche
parte**: tenere il conto delle tue copie, registrare un prestito, e ricordare i
filtri da una visita all'altra. Finché non fai una di queste, non ti viene
chiesto niente.

Le pagine di amministrazione — utenti, ruoli, permessi, accessi, job, carte non
risolte, ban e rotazioni, organizzatori — restano dietro l'accesso, e non
compaiono nemmeno nel menu di chi non ha un account.

Due conseguenze pratiche. **Un link condiviso mostra un'anteprima**: incollando
l'indirizzo di un torneo, di una lista o di un giocatore su Discord o su una
chat compare un riquadro con il nome, la data e i numeri principali, invece di
una riga grigia. L'indirizzo della home mostra la scheda del sito, con il suo
nome e cosa contiene. E in fondo a ogni pagina c'è **l'elenco di tutte le sezioni**,
così da una lista lunga non serve risalire in cima per andare altrove.

### La lingua è nell'indirizzo

`/meta` è la pagina in inglese, `/it/meta` la stessa in italiano. Cambiando
lingua col pulsante in alto si resta sulla stessa pagina, e l'indirizzo cambia
di conseguenza: un link che mandi a qualcuno arriva nella lingua in cui l'hai
copiato.

## Come si entra

L'account **te lo fai da solo**: nella pagina di accesso, sotto il modulo, c'è
*Registrati*. Servono un nome, un indirizzo email e una password; non serve un
invito e non serve che ti conosca nessuno.

Subito dopo arriva una mail con un link, e finché non lo apri l'account esiste
ma non entra: la registrazione è aperta a chiunque, quindi l'indirizzo scritto
nel modulo è una dichiarazione, e il link è quello che la verifica. Aperto il
link sei dentro, senza passare di nuovo dall'accesso.

Se la mail non si vede, prova la posta indesiderata. Se non c'è nemmeno lì,
riprova ad accedere: quando la password è giusta ma l'indirizzo non è ancora
confermato la pagina lo dice e offre *Mandamelo di nuovo*. Il link di conferma
vale un giorno; scaduto, se ne chiede un altro dallo stesso punto.

Chi invece è stato **invitato** da un amministratore non passa da qui: il link
dell'invito serve a scegliere la password ed è già la prova dell'indirizzo, e
quell'account entra senza altre conferme.

### Provare senza registrarsi

Nel Catalogo, aprendo una carta, il conteggio delle copie non c'è finché non hai
un account: al suo posto trovi *Registrati* e *Prova come ospite*.

L'ospite entra subito, senza email e senza password, e resta sulla carta che
stavi guardando. Da lì il conteggio funziona — ma non si salva: l'account
dell'ospite è **uno solo condiviso da tutti**, quindi non registra prestiti, non
ricorda i filtri e quello che uno segna sarebbe di chi passa dopo. Provando a
cambiare qualcosa compare un invito a registrarsi, e in cima a ogni pagina c'è
una striscia che lo ricorda prima ancora di provarci.

È una prova, non un modo di usare il sito: per tenere davvero il conto delle tue
carte serve un account tuo.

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

Per questo, dove le altre carte mostrano un'illustrazione, **un archetipo di
aspetto mostra una targhetta del colore dell'aspetto col nome scritto sopra**:
`Vigilance Force` non è una carta, e mettere al suo posto la figura di una base
comune qualsiasi diceva al lettore che quel mazzo giocava proprio quella —
Nightsister Lair, per dire, per ogni mazzo Vigilance Force del formato.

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
quanti sono attivi. **A barra chiusa i filtri attivi sono scritti di fianco al
titolo**, uno per etichetta, sulla stessa riga: si legge a colpo d'occhio che i
numeri a schermo valgono per un certo set e un certo formato, senza aprire nulla
e senza che la barra occupi una fascia di pagina per dirlo. Toccando un'etichetta
quel filtro si toglie.

Da telefono la barra aperta occupa quasi tutto lo schermo, quindi in fondo c'è
**Mostra i risultati**: chiude il pannello e riporta in cima all'elenco. I filtri
si applicano comunque mentre li si imposta, non c'è niente da confermare.

Quando una lista è vuota **perché i filtri non lasciano passare nulla** lo dice,
e offre di azzerarli: è diverso da una lista vuota perché non c'è ancora niente
di importato.

**Sopra la barra ci sono cinque scorciatoie**: *ultimi 7 giorni*, *ultimi 30*,
*periodo in corso*, *set in corso* e *sempre*. Ognuna porta scritto **quanti
mazzi** ci sono dentro, prima di sceglierla: la metà utile della risposta — se
c'è abbastanza roba da leggere — di solito si scopre solo dopo aver impostato i
filtri, e così invece scegliere un ambito è scegliere una dimensione del
campione. Sono la stessa cosa che si otterrebbe dai filtri, in un clic.

| Filtro | Cosa fa |
|---|---|
| **Set** | Un solo set alla volta. Di default il più recente |
| **Formato** | Premier, Limited o Eternal. Di default Premier |
| **Paese** | Un solo paese |
| **Tipo** | Il tipo di evento (Planetary Qualifier, Store Showdown…) |
| **Livello minimo** | Gli eventi da un certo livello in su: *Planetary Qualifier e superiori* tiene i PQ, i Sector Qualifier, i Regional e i Galactic, e toglie Store Showdown e tornei minori. L'ordine dei livelli è in *Sistema* |
| **Data** | Intervallo, estremi **inclusi**. Un clic sceglie l'inizio, il secondo la fine; cliccando due volte lo stesso giorno si ottiene quel giorno soltanto |
| **Piazzamento** | Solo le iscrizioni che hanno fatto un certo taglio (Top 8, 16, 32, 64). Presente dove le righe sono mazzi, tranne sulla classifica: lì è una scelta a sé, *Su quali mazzi* |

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

## Esportare i dati

La classifica del meta, la matrice degli scontri, le tabelle delle carte di un
archetipo e la classifica di un torneo hanno un pulsante **CSV**. Scarica
**esattamente la tabella che vedi**: con i filtri attivi, la stessa popolazione
e lo stesso ordine, e con tutte le colonne, anche quelle che hai nascosto. I
numeri sono scritti col punto, come li leggono tutti i fogli di calcolo, e le
percentuali sono già in punti percentuali. Gli scontri escono come un elenco di
coppie, una riga per archetipo e avversario, con i match su cui poggia ogni
percentuale.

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

Il ragionamento completo — quanto viene tirata una percentuale, e perché la
quantità non è scritta a mano da nessuna parte — sta in
[`guida-calcoli.md`](guida-calcoli.md).

## Il periodo in corso non si ferma

Fra i periodi che il filtro offre, l'ultimo di ogni formato è **ancora aperto**:
nessun ban lo ha chiuso e nessun set lo ha sostituito. Si legge «dal 31/08/2026
a oggi», e vuol dire proprio a oggi — la settimana prossima comprenderà anche i
tornei della settimana prossima.

Gli altri periodi hanno due date perché sono due fatti: il giorno in cui sono
cominciati e il giorno in cui qualcosa li ha chiusi.

Serviva distinguerli perché l'ambito scelto viene ricordato fra una visita e
l'altra: salvato come un intervallo chiuso, il periodo corrente si congelava al
giorno in cui l'avevi scelto, e la volta dopo mancavano tutti i tornei giocati
nel frattempo senza niente a schermo che lo dicesse.

**Un set tagliato più volte offre anche i periodi «da qui in poi».** Quando dentro
un set ci sono stati due cambiamenti o più — una sospensione e poi l'uscita di un
altro set, per esempio — oltre ai singoli tratti il filtro offre, per ogni
cambiamento intermedio, *dal suo giorno a oggi, e tutto quello che è venuto
dopo*. Si leggono così tre cose diverse:

- **il set intero**, scegliendo il set e nessun periodo, o con la scorciatoia
  *set in corso*;
- **tutto quello che è successo da un cambiamento in poi**, con la voce *e tutto
  quello che è venuto dopo*;
- **solo l'ultimo tratto**, cioè il *periodo in corso*.

Un set entrato nel pool a metà di un altro conta come un cambiamento: i suoi
tornei restano sotto il set di prima, e il periodo che apre porta il suo nome.

## Come sono calcolati i numeri

C'è una pagina che lo spiega, ed è raggiungibile da ogni pagina di dati: si
chiama **Metodo**, sta nel menu in alto e anche fra i collegamenti in fondo. Dentro
c'è ogni regola del sito con il motivo per cui è quella: le tre convenzioni che
valgono ovunque, perché le percentuali sono smussate e di quanto, da dove esce
la soglia sotto cui un numero diventa grigio, come nascono la rilevanza che
ordina la classifica e le vittorie sul meta, cosa entra nel Taglio, come si
leggono le carte con e senza, e
cosa non facciamo di proposito.

Non serve andarci per forza. Sopra ogni tabella c'è una riga di collegamenti —
*Come si calcolano: Vittorie, Meta %, Taglio, Rilevanza, Numeri grigi* — e
ognuno porta direttamente alla spiegazione di quella colonna. Dove una sezione
ha una sua nota, il punto interrogativo accanto al titolo la apre lì, senza
lasciare la pagina.

C'è anche una sezione sul **metodo degli altri siti**, scritta senza
caricature: cosa fa il KyberScore di swumetastats, cosa dichiara swubase sui
suoi matchup, e in cosa il nostro conto è diverso.

## Quanto è completo quello che stai leggendo

Sulle pagine di meta, sotto i filtri, c'è un riquadro che dichiara la
**copertura dell'ambito**: quanti eventi risultano sul nostro registro, quanti
hanno pubblicato la classifica, quante liste sono state registrate sulle
iscrizioni totali, e la data dell'ultimo torneo. Resta lì, sopra la tabella,
perché è la premessa di tutto quello che viene dopo — ma in una riga sola:
*Cosa manca* apre il resto, cioè l'ultimo aggiornamento e il dettaglio qui
sotto. Sulla pagina *Tornei* è sempre aperto, perché lì il dettaglio è
l'argomento e non la premessa.

Aperto, quando ce ne sono, c'è **perché** le liste che mancano mancano. Erano un
numero solo e sono tre situazioni diverse, di tre persone diverse:

| Cosa dice | Vuol dire |
|---|---|
| **mai pubblicate** | il giocatore non ha registrato nessuna lista |
| **rifiutate da melee** | la lista c'è, ma melee stesso la segna come non valida |
| **lette parziali** | l'abbiamo letta e ne abbiamo meno carte di quante melee dichiara |

Solo le ultime sono un problema nostro. Le lette parziali e le rifiutate sono
**escluse dalle percentuali delle carte**: una lista letta a metà fa sembrare che
chi la giocava avesse lasciato fuori le carte che invece non siamo riusciti a
leggere, e una rifiutata, che di carte non ne ha, sembrerebbe un mazzo che non
gioca niente. In tutti e due i casi la percentuale di ogni carta di
quell'archetipo verrebbe più bassa del vero. Il mazzo resta, con il suo
archetipo e i suoi match: è solo il conteggio delle carte a non poterlo usare.

Una lista rifiutata da melee **tiene il suo archetipo** e perde le carte: quel
marchio riguarda il regolamento del torneo, non il fatto che leader e base siano
falsi.

Se qualche evento non ha pubblicato la classifica, il riquadro li **nomina uno
per uno** con data, luogo e numero di iscritti. Quegli eventi non entrano in
nessun numero di questa pagina: non sono un errore piccolo nelle percentuali,
semplicemente non ci sono. È l'unico modo onesto di mostrare un dato
incompleto, e nessun altro sito lo fa.

Sulla pagina *Tornei* lo stesso riquadro porta anche il conto **settimana per
settimana**: il totale dice quanto manca, questo dice se è stato un fine
settimana storto o se manca sempre, che è la metà che decide se una linea di
andamento si può leggere. Dove l'evento nomina l'organizzatore, il nome è
scritto accanto: chi non ha pubblicato una classifica è un fatto pubblico su un
evento pubblico.

## Quando i filtri cambiano il significato, non solo il contenuto

Alcuni filtri non restringono una tabella: cambiano cosa vuol dire quello che
ci leggi. Quando ne attivi uno, compare un avviso e resta finché è attivo.

| Cosa hai attivato | Cosa cambia |
|---|---|
| Un **taglio** (Top 8, 16, 32, 64) | Le percentuali di vittoria salgono per costruzione: stai leggendo solo i mazzi che hanno vinto abbastanza da entrare nel taglio |
| La **matrice degli scontri** | Gli specchi sono inclusi, e uno specchio è al 50% per costruzione: tira ogni percentuale verso la media |

L'avviso c'è solo quando la distorsione è davvero attiva. Un cartello sempre
presente è un cartello che si smette di leggere.

## Un periodo vuoto non svuota la pagina

Se scegli un periodo in cui non si è ancora giocato niente — tipicamente i
primi giorni dopo un ban — la classifica non diventa una tabella vuota: mostra
il **periodo precedente**, con un avviso in evidenza che dice quale stai
guardando e un pulsante per rendere quel periodo la tua scelta.

Un solo passo indietro. Due sarebbero un meta di prima di un cambiamento su cui
nessuno ti ha chiesto niente.

## La settimana

C'è una pagina che risponde a una domanda diversa da tutte le altre: non «com'è
il meta», ma **«cosa è cambiato da quando ho guardato l'ultima volta»**. Si
chiama *La settimana* ed è nel menu in alto.

L'unità è il fine settimana di tornei, non la settimana del calendario: una
settimana qui va da lunedì a domenica proprio perché così il sabato e la
domenica restano insieme, in fondo alla settimana a cui appartengono. Il nome
però è quello del sabato, perché è così che si chiama un weekend parlando.

Dentro trovi:

| Riquadro | Cosa dice |
|---|---|
| **In cima** | Quanti tornei e quante iscrizioni, con il confronto sulla settimana prima |
| **Chi ha vinto** | I vincitori degli eventi più grandi, con il mazzo che hanno portato |
| **Chi si è mosso** | Chi è salito, chi è sceso e chi è comparso adesso, in punti di quota di meta rispetto alla settimana precedente |
| **Come si è mossa la settimana** | Tutti gli archetipi della settimana, ordinati per quota, con la distanza fra dov'erano la settimana prima e dove sono adesso disegnata su una traccia |
| **Scontri che si sono mossi** | I matchup che si sono spostati rispetto a **tutto quello giocato prima**, non rispetto al 50% |
| **Carte mai viste prima** | Carte che nessuna lista aveva registrato nel mazzo principale prima di questa settimana |

In *Chi si è mosso* ci sono tre nomi per verso, che è la lunghezza giusta per un
titolo di giornale e quella sbagliata per sapere **se la settimana si è mossa**:
i tre più grandi esistono comunque, anche in una settimana in cui non è successo
niente. *Come si è mossa la settimana* mostra invece tutti gli archetipi: la
parte colorata di ogni traccia è lo spostamento — verde se è salito, rosso se è
sceso — e la barra scura è la quota di oggi. La scala è la stessa per tutte, così
una riga che si è mossa poco è visibilmente più corta di una che si è mossa
tanto. Un mazzo che nessuno aveva registrato la settimana prima non ha una parte
colorata: non è salito da zero, è che non c'è una settimana prima con cui
confrontarlo.

Ogni settimana ha un **indirizzo suo** e resta lì per sempre: in fondo alla
pagina c'è l'elenco di tutte, e ognuna si apre da sola. Una settimana in cui non
si è giocato niente non ha una pagina — non è una settimana silenziosa, è una
settimana che non c'è.

Il lunedì a mezzogiorno il resoconto arriva anche **sul canale Discord**, con i
primi tre mazzi e chi ha vinto l'evento più grande — dopo che gli import del
mattino hanno finito di riempire la settimana, non prima. È un motivo per aprire la pagina, non
una copia della pagina. L'invito al canale sta **in fondo a ogni pagina**: è
l'unico collegamento fuori dal sito che il sito si porta addosso, e c'è perché il
server pubblica quel resoconto da solo ogni lunedì e nient'altro lo diceva.

## Cliccare un archetipo lo apre

Ovunque compaia una coppia leader + base — la classifica, la matrice degli
scontri, la classifica di un torneo, la carriera di un giocatore, una lista
aperta, i riquadri della dashboard — **cliccarla porta alla pagina di
quell'archetipo**. Non serve tornare alla classifica e ritrovarcelo.

Quella pagina ha un indirizzo suo, del tipo `/meta/cad-bane-still-faster-than-you/vigilance`,
quindi si manda a qualcuno e resta valida.

### Cosa c'è dentro

**In alto, come va.** Posizione in classifica, percentuale di vittoria smussata
e grezza, vittorie sul meta, Taglio con la percentuale e l'atteso da cui viene, quota di meta e match
giocati.
Ogni numero porta sotto di sé il campione su cui è calcolato. Le vittorie sul
meta stanno accanto alle vittorie perché si leggono una contro l'altra: vedi
*Rilevanza e vittorie sul meta* nella sezione Meta.

Sotto la quota di meta c'è anche **quanto si è mossa nell'ultimo fine settimana
concluso**, in punti percentuali. Sono due domande diverse — «quanto è grande
questo mazzo in quello che sto guardando» e «sta crescendo» — e la seconda è
quella per cui si torna il lunedì. Non compare per un archetipo che la settimana
prima non c'era: non c'è un numero da cui farlo partire.

**«Di cosa è fatto».** Due tabelle affiancate, mazzo principale e sideboard,
perché sono due decisioni diverse: il main è la costruzione, il side è il piano
contro un avversario preciso. Dentro ciascuna, le carte sono divise in tre
gruppi per quanto sono diffuse, con la soglia scritta accanto al titolo:

| Gruppo | Vuol dire |
|---|---|
| **Nucleo** | In almeno l'80% delle liste. Toglierle vuol dire giocare un altro mazzo |
| **Comuni** | Fra il 33% e l'80%. La lista resta riconoscibile con o senza |
| **Flessibili** | Sotto il 33%. Qui sta la scelta di chi costruisce |

Accanto al nome di alcune carte del mazzo principale c'è l'etichetta **Firma**.
La diffusione dice quante liste giocano una carta, ma non se la carta è *di
questo mazzo* o di tutti i mazzi dei suoi colori: un 90% può essere un 90% di
ogni lista con quel leader e quegli aspetti, e allora non distingue niente. La
firma confronta le due cose: la percentuale di liste dell'archetipo che la
giocano, divisa per la stessa percentuale fra **tutte le liste dell'ambito con
gli stessi aspetti del leader**, questo archetipo compreso. È **firma** quando
questo rapporto arriva ad almeno 1,5 — una volta e mezzo più diffusa qui che nei
colori — e la carta è in almeno un terzo delle liste. Il rapporto esatto si legge
passando sopra l'etichetta, ed è nel CSV.

Il metro è 1: una carta a 1 è giocata qui quanto nei colori. Un archetipo che da
solo fa gran parte dei mazzi nei suoi colori ha rapporti bassi per forza, perché
è lui stesso buona parte del confronto. La firma dice **associazione**, non
rendimento: se una carta fa vincere lo dice lo *Scarto*, e le due cose non vanno
confuse.

Ogni riga è una carta, e le colonne sono queste:

| Colonna | Cosa dice |
|---|---|
| **Giocata in** | In quante liste di quell'archetipo sta, in quella zona, e la percentuale |
| **Senza** | Le vittorie delle liste che in quella zona non ce l'hanno: è il metro |
| **1 / 2 / 3** | Le vittorie di chi la porta in quel numero di copie, e quante liste sono |
| **Scarto** | Le vittorie di chi la gioca meno quelle di chi non la gioca |

Le colonne per numero di copie sono il motivo per cui la tabella non somma: una
carta in 3 copie e la stessa in 1 sono due scelte diverse, e sommarle nasconde
esattamente il confronto che stai cercando.

Sono tutte percentuali, ma non sono la stessa cosa, e infatti sono disegnate in
tre modi diversi:

| Come è disegnata | Cosa vuol dire |
|---|---|
| Barra grigia che riempie la cella | Una diffusione: quanto è lunga, tanto è diffusa |
| Cella tinta di verde o di rosso | Una percentuale di vittoria, sopra o sotto la media dell'archetipo |
| Numero col segno, verde o rosso | Lo scarto, l'unico numero con un segno in tutta la pagina |

La tinta si scurisce man mano che la percentuale si stacca dalla media, così una
colonna si scorre invece di leggerla. E **resta assente sotto la soglia di
campione**: una cella che poche liste hanno giocato non ha diritto di sembrare
una risposta. Verde e rosso qui sono sempre rispetto alla media dell'archetipo,
mai rispetto al 50%.

Nessuna tabella si apre e si chiude: le carte ci sono tutte, e ogni tabella
scorre dentro il suo riquadro invece di allungare la pagina.

**Lo scarto è la colonna che non trovi altrove.** È la percentuale di vittoria
delle liste che giocano quella carta meno quella delle liste dello stesso
archetipo che non la giocano. `+4.2` vuol dire che chi la porta vince quattro
punti in più di chi la lascia fuori, a parità di mazzo.

Il confronto è **dentro la zona in cui stai leggendo**. Nella tabella del
sideboard il gruppo di controllo sono le liste che quella carta nel sideboard
non ce l'hanno — anche se ce l'hanno nel main. Altrimenti una carta che tutti
giocano nel mazzo principale e qualcuno anche in side risultava «quasi tutte la
giocano» sotto il titolo del sideboard, che è la risposta a una domanda che
nessuno aveva fatto.

Al posto del numero può comparire una di tre frasi, e dicono cose diverse:

| Cosa leggi | Vuol dire |
|---|---|
| **la giocano tutte** | Nessuna lista la esclude: non c'è un secondo gruppo da confrontare |
| **quasi tutte** | Chi la esclude è troppo poco perché la sua percentuale significhi qualcosa |
| **poche liste** | È la carta stessa a essere giocata da troppe poche liste |

Le soglie non sono fisse: si adattano a quante liste ha l'archetipo che stai
guardando, e servono **entrambi** i gruppi abbastanza grandi. Due liste che
hanno fatto molte partite non bastano: sono due persone, non due prove.

Main e sideboard hanno diffusioni separate. Una carta in tutti i mazzi
principali e in un solo sideboard risulta al 100% sopra e all'1% sotto, perché
sono due domande diverse.

**Fra quali liste.** I tre pulsanti — tutte, solo Top 8, solo vincitori —
ricalcolano le carte su quel sottoinsieme. È il modo più diretto per vedere cosa
distingue una lista che vince da una che partecipa. I numeri in alto restano su
tutte le liste.

**Solo contro.** Accanto ai tre pulsanti c'è un campo per scegliere un
avversario: le due tabelle si ricalcolano sulle sole partite giocate contro
quell'archetipo. È la domanda «questa carta è buona *qui*»: una tre copie in
side che sul campo intero sembra peso morto è spesso il motivo per cui il mazzo
batte un avversario preciso. Si sceglie anche cliccando il nome di un avversario
nella tabella dei matchup. Un matchup è una fetta di una fetta, quindi sotto una
certa soglia le percentuali restano grigie e la pagina lo scrive.

**I filtri ci sono anche qui**, in cima alla pagina: set, formato, periodo,
paese e tipo di torneo. Tutta la pagina — i numeri in alto, le carte, i matchup,
le liste — si ricalcola su quello che scegli. Se restringi a un ambito in cui
quell'archetipo non è mai stato registrato la pagina te lo dice e resta lì:
basta allargare.

Il **taglio** invece qui non sta nei filtri: sono i tre pulsanti sopra le
tabelle. Non è la stessa cosa detta due volte, sono due cose diverse — i
pulsanti scelgono su quali liste sono contate le carte e lasciano i numeri in
alto su tutte, mentre il filtro restringeva la pagina intera. Un controllo che
sulla stessa pagina vuol dire due cose a seconda di dove lo tocchi è peggio di
entrambi, quindi ne è rimasto uno solo. Se arrivi qui con un taglio già scelto
altrove, questa pagina lo ignora e te lo ridà come pulsante.

I tre pulsanti e la scelta dell'avversario **non riempiono la cronologia**: sono
viste della stessa pagina, quindi «Torna alla classifica» torna alla classifica
invece di ripercorrere una per una le popolazioni che hai provato.

### La lista automatica

Sopra le tabelle delle carte c'è **una lista costruita dai risultati
dell'archetipo**, con lo stesso ambito e la stessa popolazione scelti per le
tabelle: con *Top 8* attivo, è la lista delle top 8. Si costruisce in due passi.

- **I pilastri**: le carte che almeno l'80% delle liste gioca nel main. Sono
  l'archetipo, non una scelta, ed entrano per prime.
- **Le scelte per il rendimento**: i posti che restano vanno alle carte con cui
  le liste hanno vinto di più rispetto alle liste dello stesso archetipo che non
  le giocano, **contando quanto ci si può fidare del numero**. I risultati di
  poche partite vengono riportati verso la media dell'archetipo, e poi a ogni
  vantaggio si toglie l'incertezza del suo campione: una carta giocata in cento
  partite al 55% passa davanti a una giocata in due partite al 60%, perché il
  secondo numero potrebbe essere qualsiasi cosa. Una carta che rende davvero di
  più, su abbastanza partite da vederlo, resta comunque prima. Non entrano le
  carte giocate da meno del 2% delle liste, e mai da una lista sola: sono l'idea
  di pochi, non una scelta del campo.
- Se i posti non bastano a riempirsi così, **per arrivare al numero di carte
  che chiede la base** entrano le più giocate fra quelle rimaste.

Il main ha **50 carte, o quante ne chiede la base**: alcune basi spostano il
minimo, come Data Vault che lo porta a 60 o Thermal Oscillator che lo porta a 45,
e la lista le rispetta. La regola si legge dal testo della base stessa, quindi
vale anche per le basi dei set futuri che fanno lo stesso; quando la base sposta
il numero, sotto il titolo del main c'è scritto.

Le copie di ogni carta sono il numero che ha reso di più, con la stessa
correzione: quasi sempre è quello che gioca la maggior parte delle liste, a meno
che un altro numero non renda chiaramente meglio. Il
**sideboard**, dieci carte, segue la stessa regola: prima le carte che tiene nel
side almeno l'80% delle liste, poi quelle con cui le liste hanno vinto di più
rispetto a chi non le tiene, con la stessa correzione per i campioni piccoli.
Una carta che il 40% delle liste tiene nel side, ma con cui le liste vincono
quanto senza, è un'abitudine e non una risposta: lascia il posto a una che i
risultati sostengono. Leader e base sono le stampe che queste
liste registrano più spesso.

Ogni riga dice quante liste giocano la carta e quanti **punti di vittoria** porta
rispetto a chi non la gioca. Va letto su quella base: *+3* vuol dire che le
liste con quella carta hanno vinto tre punti più delle altre dello stesso
archetipo, ed è tanto, perché il confronto è fra liste quasi uguali. Un trattino
vuol dire che la giocano tutte: non c'è un gruppo senza con cui confrontarla.
Con poche liste in ambito la lista lo dice da sé: va presa come uno spunto.

Il riquadro **parte chiuso**, per non spingere le tabelle una schermata più giù
a chi è venuto per quelle: si apre toccando il titolo. Se lo lasci aperto, il
browser se lo ricorda da un archetipo all'altro.

**Copia JSON per swudb** mette negli appunti la lista nel formato che swudb
importa. *Copia come testo* la dà divisa in Leader, Base, Deck e Sideboard, da
incollare in una chat. *Scarica .json* la salva come file.

**Gioca su Karabast** copia la lista e apre Karabast, il simulatore, in una
nuova scheda: lì si aggiunge un mazzo e si incolla. Karabast non ha un indirizzo
che apra un mazzo già caricato, quindi l'incolla è un passo che resta a te. Lo
stesso pulsante c'è sotto le liste importate e sulla pagina di ogni lista vera,
dove copia il link della lista su melee, che Karabast sa leggere.

### Quanto ne hai già

Sotto la lista, con un account, c'è **quanto di quella lista hai già**, leader e
base compresi: le copie che possiedi su quelle che servono, con una barra.
Contano tutte le stampe e tutte le lingue di una carta, perché a un mazzo non
importa se la terza copia è una hyperspace. Sotto ci sono le carte che mancano,
con quante ne hai, e **quanto costa completarla** alla stampa normale, che è il
modo più economico di avere la carta. Le carte senza prezzo sono dette a parte.

Se alcune copie che possiedi sono **in prestito**, il riquadro lo dice: la lista
la possiedi, ma per giocarla adesso ti mancano quelle che ha qualcun altro. Le
copie che hai ricevuto in prestito contano invece come disponibili.

*Aggiungi le mancanti ai desideri* mette le carte che mancano nella lista dei
desideri, con il numero di copie che la lista richiede.

**In fondo**, due riquadri affiancati: **tutti i matchup** del mazzo, ordinati
per percentuale di vittoria con quelli su pochi match in coda e in grigio, e le
**liste vere** di quell'archetipo. Anche questi scorrono dentro di sé: non c'è
niente da aprire.

Accanto c'è **Chi lo gioca meglio**: i piloti con più titoli e più Top 8 su quel
mazzo nell'ambito scelto, ognuno con il suo record e collegato alla sua scheda.
Sopra l'elenco c'è il palmarès dell'archetipo intero, cioè quanti Top 8 e
quanti titoli ha fatto, e quanti di quei Top 8 sono diventati un titolo. Top 8 e
titoli contano solo i tornei conclusi da 16 giocatori in su: in un torneo da
dieci persone il primo posto è un piazzamento, non un taglio superato. Qui il
Top 8 resta un Top 8 anche nei tornei di due giorni, perché è un risultato da
palmarès e non una percentuale da confrontare. Il metro per leggere *dal Top 8 al titolo* è uno su otto,
cioè il 12,5%, la quota che spetterebbe a un mazzo qualunque fra gli otto.

Le liste vere possono essere **meno delle iscrizioni** che compaiono sotto la
quota di meta, e quando succede il riquadro dice quante mancano. Sono giocatori
che quel mazzo l'hanno portato ma di cui non c'è una lista da aprire: non l'hanno
pubblicata, oppure melee l'ha segnata come non valida. Contano nella quota di
meta, perché il mazzo al tavolo c'era, e restano fuori dalle tabelle delle
carte, che si leggono sulle stesse liste elencate qui.

Stessa cosa per i nomi propri: **il nome di un giocatore apre la sua scheda** e
**il nome di un torneo apre l'evento**, in ogni elenco in cui compaiono.

E **il nome di una carta mostra la carta**: col mouse sopra, ovunque compaia —
una decklist, le tabelle di un archetipo, la dashboard — si apre l'immagine,
come sulle miniature. Su telefono si tocca la miniatura accanto.

---

## Come si gira per il sito

Su uno schermo largo la navigazione è una **colonna a sinistra**, sempre
presente. Le voci con una freccia si aprono e mostrano le pagine che
contengono; quella della pagina che stai leggendo si apre da sola. In fondo alla
colonna ci sono l'accesso, la lingua e il tema.

Il pulsante in alto a destra della colonna la **riduce a sole icone**, e la
scelta resta: se preferisci lo spazio alla tabella, il sito se lo ricorda anche
la prossima volta che entri. Con la colonna ridotta, cliccare una voce con
sotto-pagine la riapre invece di lasciarti indovinare.

Sotto i 1024 pixel — tablet in verticale, telefono — la colonna sparisce e
tornano la barra in alto col menu e la fila di schede in fondo: una colonna di
navigazione su uno schermo stretto è un quarto dei dati in meno.

## Da telefono

L'app è pensata per essere aperta in piedi, fra un turno e l'altro, quindi sotto
una certa larghezza cambia forma invece di rimpicciolirsi. Sopra, all'opposto,
usa lo schermo che ha: le pagine di dati arrivano a 1280px, che su un monitor
grande sono due colonne in più di tabella e i nomi dei mazzi scritti per intero
invece che troncati.

In basso compare una **barra con le cinque pagine** che si aprono più spesso:
Dashboard, Classifica, Scontri, Decklist, Tornei — nello stesso ordine in cui
stanno nel menu in alto.

Da computer il menu in alto ha una voce per domanda: **Dashboard**, **Meta**,
**Scontri**, **Settimana**, **Ban e rotazioni**, **Metodo**, **Risultati**,
**Carte**, **Notizie** e **Sistema** — prima quello che il sito calcola, poi come
lo calcola, poi l'archivio da cui l'ha calcolato. *Meta nel
tempo* non c'è di proposito: è la stessa classifica tagliata in un altro modo, e
il pulsante che la apre sta subito sotto il titolo della classifica, dove si è
già quando viene voglia di aprirla.

Il **menu in alto, da telefono, non le ripete**: elenca solo quello che la barra
in basso non ha già. Elencando tutto erano una ventina di voci, cioè un pannello
più alto dello schermo — e un pannello che non ci sta non ha dove andare, quindi
sui telefoni più piccoli le ultime voci e l'uscita restavano fuori dal bordo
senza modo di raggiungerle. Se anche così non ci sta, il menu scorre.

Le tabelle lunghe — decklist, tornei, giocatori — diventano **una scheda per
riga**, con ogni numero etichettato: una tabella a cinque colonne dentro uno
schermo di telefono lascia tre caratteri per colonna, e rimpicciolire il testo
per farcela rende illeggibile proprio il dato per cui la tabella esiste. Non
avendo più le intestazioni su cui cliccare, sopra l'elenco compaiono i pulsanti
di ordinamento.

**Gli elenchi lunghi sono alti quasi uno schermo**: quanto è alta la finestra,
meno la barra in alto che resta comunque sopra di loro e meno una striscia di
pagina lasciata scoperta sotto. Quella striscia serve: un elenco alto esattamente
quanto lo schermo prende la rotella ovunque si trovi il puntatore, quindi scorrono
le righe e la pagina sotto non si muove più, e da telefono non resta un bordo da
cui trascinare. Titolo, filtri e ordinamenti stanno sopra la lista e su un
telefono se ne prendono la maggior parte, quindi la pagina scorre un poco per
portare l'elenco al suo posto — un colpo di pollice — e da lì in avanti scorre
l'elenco.

---

# Le pagine

## Dashboard

È la **home**: l'indirizzo del sito, senza niente dopo, apre questa. Non calcola
niente di suo: ogni riquadro è un estratto di una pagina più grande, e il
collegamento in alto a destra porta lì.

| Riquadro | Cosa mostra |
|---|---|
| **Il weekend in corso** | Quanti eventi del fine settimana sono già sul registro, chi ha già vinto, chi è in testa finora, e quando il registro è stato aggiornato l'ultima volta |
| **Mazzi migliori** | I primi archetipi della classifica, con la loro rilevanza |
| **Chi si muove** | Chi ha guadagnato e chi ha perso più quota di meta fra le ultime due settimane e le due precedenti |
| **Carte del momento** | Le carte più giocate del campo, e quelle che rendono di più a chi le gioca |
| **Prezzi in movimento** | Le carte che il mercato ha rivalutato o svalutato di più nelle ultime due settimane |
| **Ultimi tornei** | Gli eventi importati più di recente, con paese, data e partecipanti |
| **Ultime notizie** | Gli ultimi articoli pubblicati dall'editore |
| **Ultimo import** | Com'è finita l'ultima esecuzione. Solo per chi vede i job |
| **Carte non risolte** | Quanti nomi di carta non corrispondono a nessuna stampa, e i primi di quei nomi. Solo per chi può sistemarli |

La dashboard porta la stessa barra dei filtri delle altre pagine e lo stesso
ambito ricordato: i mazzi e i tornei elencati sono quelli che le pagine piene
mostrerebbero con gli stessi filtri. Le notizie no — non hanno né set né formato.

I riquadri sono **alti quanto quello che contengono**, e le coppie affiancate
contengono lo stesso numero di righe apposta, così la fila finisce alla stessa
altezza da entrambi i lati invece di lasciare mezzo schermo di carta bianca su
un lato. Gli ultimi due — *Ultimo import* e *Carte non risolte* — sono invece
tenuti alti uguale, perché contengono poche righe e nessuna delle due è una
lista.

**Il weekend in corso** è l'unico riquadro che risponde a una domanda sul
presente. Il sabato e la domenica — e il lunedì, mentre l'import recupera —
accanto alla data c'è un pallino che pulsa, e il riquadro si **aggiorna da solo**
finché la scheda è quella che stai guardando. Dal martedì al venerdì mostra il
fine settimana appena passato: la settimana in cui ti trovi tiene il suo weekend
in fondo, quindi per quattro giorni «questo weekend» vuol dire quello di prima.

Dentro ci sono tre cose che cambiano davvero mentre il weekend va avanti:

- **Chi ha già vinto** — i vincitori degli eventi più grandi già chiusi, col
  mazzo che hanno portato. Il primo dato reale della domenica sera.
- **In testa finora** — i tre archetipi con più quota nel weekend. Sono
  dichiarate **provvisorie**, ed è importante: un fine settimana importato a metà
  non è un metagame, e la percentuale che leggi adesso non è quella che il report
  del lunedì scriverà.
- **Il confronto con la settimana scorsa**, tagliata **allo stesso punto della
  sua settimana**. Non contro un weekend finito: paragonato a una settimana
  intera, un sabato pomeriggio risulterebbe sempre un crollo di partecipazione,
  che è un artefatto dell'orologio e non un fatto sul gioco.

La riga dell'**ultimo aggiornamento** è il motivo per cui il riquadro esiste:
senza, «3 tornei» e «l'import non è ancora passato» si leggono uguale. Durante il
fine settimana l'import gira ogni tre ore dal primo pomeriggio a notte, quindi i
numeri qui si muovono davvero; negli altri giorni gira una volta al mattino.

**Chi si muove** mette a confronto la **media delle ultime due settimane
concluse** con quella delle due precedenti. Non settimana contro settimana: così
un archetipo i cui giocatori hanno saltato un fine settimana risultava crollato,
e uno che aveva preso un evento grosso risultava esploso. Su un mese un
movimento deve reggere due fine settimana prima di comparire qui.

**La settimana in corso non viene contata.** Contiene solo quello che è stato
importato finora — spesso un negozio di martedì — e paragonata a una settimana
intera fa sembrare in discesa tutto il campo insieme.

Compaiono solo gli archetipi presenti in entrambi i periodi: chi si affaccia per
la prima volta non è "in salita", è un mazzo senza storia con cui confrontarsi.
Ed è richiesta una quota minima, altrimenti i primi in elenco sarebbero sempre
mazzi passati da una iscrizione a due, che in percentuale è il movimento più
grande possibile e in ogni altro senso il più piccolo.

**Carte del momento** è la via d'ingresso al catalogo per chi non ha ancora una
carta in mente — che è il verso in cui si sta quando un set è appena uscito; ogni
riga apre la pagina di quella carta. Due elenchi: *le più giocate*, con la
quota di liste che le contiene, e *quelle che rendono di più*, ordinate per
quanti punti percentuali guadagna chi le gioca rispetto a chi nello stesso
archetipo le ha lasciate fuori. Solo mazzo principale. Il secondo elenco chiede
un numero minimo di liste, altrimenti in cima ci sarebbe sempre una carta giocata
da tre mazzi fortunati.

**Prezzi in movimento** confronta la prima e l'ultima quotazione delle ultime due
settimane. Compaiono solo le carte che qualcuno ha davvero registrato in una
lista — il listino riprezza migliaia di carte che nessuno gioca — e sono escluse
sia le carte da pochi centesimi, dove un centesimo di arrotondamento è già una
percentuale a due cifre, sia i salti troppo grandi per essere un mercato: oltre
un fattore quattro è quasi sempre l'import che per un giorno ha agganciato la
stampa sbagliata. Cliccando una carta si apre la sua pagina.

## Meta

La classifica. Una riga per archetipo, ordinata per rilevanza.

Sopra la classifica c'è **Cerca un mazzo**: scrivendo il nome di un leader o di
una base la tabella mostra solo i mazzi che corrispondono, e **ognuno resta con
la sua posizione in classifica**. Serve a trovare a che posto è un mazzo senza
scorrere centinaia di righe.

### Tre modi di guardarla

Sopra la tabella ci sono tre scelte che non sono filtri: non cambiano *di cosa*
parlano i numeri, ma a che grana sono contati, su quali mazzi e come sono
disegnati. Stanno nell'indirizzo, quindi «il formato per aspetti, solo i
vincitori» è una pagina che si manda a qualcuno, e il tasto indietro del browser
ripercorre le letture.

**Raggruppa per** — la stessa riga di partite contata a sei grane diverse:

- **Leader e base**, che è l'archetipo e resta quello di partenza;
- **Leader**, cioè un leader con tutte le basi che gli sono state messe sotto;
- **Base**, che risponde a quali basi reggono il formato;
- **Aspetto**, le quattro quote più le liste di cui non sappiamo la base;
- **Aspetti del leader**, la coppia su cui un leader è costruito — Aggression e
  Villainy, per dire. È la lettura più veloce del formato, e per chi inizia
  spesso l'unica comprensibile. Le due metà sono ordinate sempre allo stesso
  modo, o la stessa coppia comparirebbe due volte;
- **Set del leader**, che dice se si sta ancora giocando con i mazzi della
  stagione scorsa.

Le quote sommano a cento su ognuna, perché è la stessa somma divisa in modo
diverso. E su ogni grana valgono le stesse regole di sempre: vittorie smussate,
rilevanza, vittorie sul meta, conversione.

**Su quali mazzi** — tutti, solo quelli che hanno chiuso in Top 8, solo i
vincitori. Era un filtro sepolto nella barra e quasi nessuno lo trovava, ed è
invece una delle domande che si fanno più spesso. Scegliendo qualcosa di diverso
da *tutti* compare l'avviso di sempre: guardare solo chi ha vinto significa
guardare i mazzi dopo aver saputo com'è andata, e il Taglio perde senso perché
numeratore e denominatore coincidono.

**Le colonne** — sopra la tabella, da computer, ci sono i nomi delle colonne
facoltative: si accendono e si spengono a piacere e la scelta resta anche
cambiando pagina. Due sono spente all'inizio: **Record**, cioè vittorie,
sconfitte e pareggi scritti per esteso — 57% su quattrocento match e 57% su nove
sono lo stesso numero e non la stessa affermazione — e **Partite %**, le partite
vinte invece dei match. Il mazzo e la posizione non si possono
spegnere: senza quei due la riga non è di nessuno. Da telefono non compaiono,
perché lì ogni riga è già una scheda con ogni numero etichettato.

**Tabella, grafico o quota × vittorie** — il grafico è una barra per riga: la lunghezza è la quota
di meta, in scala sulla barra più alta in elenco e non su un massimo fisso,
altrimenti in un formato senza mazzi dominanti sarebbero tutte corte uguali. A
destra una seconda barra più piccola è lo scarto dal 50% di vittorie, disegnata
da metà: a destra chi vince più della media, a sinistra chi vince meno. Il 50 è
l'asse e non il fondo, perché ogni match è registrato da entrambe le parti e la
media del campo è cinquanta per costruzione. I numeri restano scritti accanto
alle barre: la scala serve a confrontare, non a sostituirli.

**Quota × vittorie** è la terza vista: un punto per mazzo, con la quota di meta in
verticale e le vittorie sul meta in orizzontale. Le due domande che si fanno a
una classifica — cosa incontrerò, cosa vince — stanno sui due assi invece che
dentro un numero solo: in alto a destra i mazzi giocati e vincenti, in basso a
destra quelli che vincono ma si vedono poco. La barra che attraversa ogni punto è
il suo intervallo al 95% e la linea tratteggiata è il 50%: un mazzo la cui barra
la attraversa non si può dire né sopra né sotto il campo. Il colore è l'aspetto
del mazzo, come altrove; i nomi dei primi sono scritti accanto, gli altri
compaiono passando sopra al punto, e un clic apre il mazzo. Si vedono i primi per
rilevanza — venticinque da computer, dodici da telefono — perché la coda lunga
sarebbe una nuvola in fondo che la tabella elenca già.

| Colonna | Cosa dice |
|---|---|
| **#** | Posizione nell'ordinamento a schermo. Riordinando per un'altra colonna si rinumera |
| **Mazzo** | Leader e base. Cliccando si apre il rendimento delle carte di quel mazzo |
| **Rilevanza %** | La quota di meta pesata per le vittorie. È l'ordine della classifica, per questo sta accanto al mazzo |
| **Match** | Match giocati dai mazzi di quell'archetipo, bye esclusi |
| **Vittorie %** | Match vinti, pareggio = mezza vittoria. Sotto la grezza. Verde o rosso solo se l'intervallo al 95% sta tutto da una parte del 50% |
| **Vittorie sul meta %** | Le vittorie contro il campo pesato per rilevanza: vedi sotto. Sotto l'intervallo al 95%, e il colore è la fascia |
| **Taglio** | Quante volte l'atteso il mazzo passa il primo taglio del torneo. Sotto la percentuale con l'atteso, la grezza e le iscrizioni: vedi sotto |
| **Meta %** | Quota di iscrizioni sul totale. La barra è piena al 15% |

Sopra la tabella una riga dice cosa contano davvero le tre percentuali: due sono
smussate e una è misurata solo su una parte del campo, e un'intestazione di
colonna non ha spazio per dirlo — è così che la vecchia colonna sui Top 8 finiva
letta come "quanti dei suoi tornei ha vinto".

Da telefono la tabella diventa una scheda per mazzo con ogni numero etichettato,
e i pulsanti in alto scelgono l'ordinamento. L'elenco **si allunga scorrendo**:
un formato maturo ha centinaia di archetipi, e disegnarli tutti insieme — ognuno
con la sua illustrazione — bloccava la pagina per qualche secondo all'apertura.
In fondo è scritto quanti se ne stanno vedendo sul totale.

### Rilevanza e vittorie sul meta

**Rilevanza %** — la quota di meta di un mazzo moltiplicata per la sua
percentuale di vittorie, divisa per la somma dello stesso prodotto su tutti i
mazzi dell'ambito:

`Rilevanza = (Meta % × Vittorie %) / somma di (Meta % × Vittorie %) su tutti`

Somma a cento, come la quota, ed è la parte del campo per cui bisogna
prepararsi: un mazzo conta sia per quanto spesso lo si incontra sia per quanto
spesso vince quando lo si incontra. **Si legge contro la sua Meta %, non in
assoluto.** Una rilevanza più alta della quota è un mazzo che vince più della
media del campo; più bassa, uno che vince meno. Due mazzi con la stessa quota si
separano per le vittorie, e un mazzo fortissimo che quasi nessuno gioca resta
comunque sotto uno buono che gioca mezza sala. Le vittorie usate sono quelle
smussate, così un mazzo portato una volta che ha vinto tutto non pesa quanto uno
portato due volte.

Le percentuali di vittoria stanno quasi tutte in una fascia stretta intorno al
50%, quindi **la rilevanza resta vicina alla quota**: dice cosa si incontrerà,
non cosa vince. Per vedere chi vince si ordina per **Vittorie sul meta %**,
guardando i match accanto: anche smussata, in cima può finire un mazzo con
pochi match e una manciata di iscrizioni.

**Vittorie sul meta %** — la percentuale di vittorie contro il campo **pesato
per rilevanza**, invece che contro gli avversari che il mazzo ha incontrato per
caso: la media dei suoi matchup, ognuno con il peso della rilevanza
dell'avversario. **Si legge contro la Vittorie % dello stesso mazzo**, ed è lo
scarto fra le due che dice qualcosa:

- più alta: il mazzo batte proprio i mazzi che contano, e il suo record lo
  sottostima;
- più bassa: il record è stato fatto contro avversari poco giocati o deboli, e
  contro il campo vero renderà meno di quanto dice;
- uguale: non c'è prova che vada meglio o peggio contro qualcuno in particolare.

Anche qui i matchup sono smussati. Di quanto un matchup si scosta dal record
generale del mazzo viene ridotto in proporzione ai match su cui si regge, e un
avversario mai incontrato conta come la percentuale di vittorie del mazzo. Senza,
un 2-0 contro il mazzo più giocato peserebbe come un matchup vinto per sempre. Il
mirror conta come gli altri matchup, cioè al 50%: è un avversario che si incontra
davvero. Esiste anche una versione **grezza**, la media pesata dei matchup così
come sono registrati e solo sugli avversari incontrati: passando sopra al numero
la si legge, ed è nel CSV. Su un mazzo con pochi match si allontana molto dalla
smussata, ed è il motivo per cui la tabella non la mostra.

**L'intervallo e la fascia.** Sotto le vittorie sul meta c'è l'intervallo in cui
la percentuale cade con il 95% di probabilità, letto dalla stessa distribuzione
che la smussa: più match ha il mazzo, più è stretto. Il colore del numero è la
sua **fascia**:

- **sopra il campo**, in verde, quando l'intervallo sta tutto sopra il 50%;
- **sotto il campo**, in rosso, quando sta tutto sotto;
- **in linea**, senza colore, quando il 50% ci sta dentro;
- **campione insufficiente**, in grigio, quando il mazzo ha meno match della
  soglia dei numeri grigi.

La fascia **non** dice chi è meglio degli altri: dice chi batte il campo meglio
del caso. Con i campioni da torneo molti mazzi restano in linea, soprattutto in
un set appena uscito, e non è un difetto: un 53% su poche decine di match è
davvero compatibile con un mazzo da 50%. La stessa regola colora le Vittorie %,
sul loro intervallo. Sulla pagina del mazzo, sotto le vittorie sul meta, c'è
scritta la fascia con il suo intervallo.

Con un filtro su *Su quali mazzi* il campo che pesa è quello filtrato: guardando
solo il Top 8, le vittorie sul meta pesano gli avversari con la rilevanza che
hanno fra i mazzi del Top 8.

**Il Taglio non entra in nessuna delle due.** È informativo e ordinabile.

### Come leggere il Taglio

Delle iscrizioni di quel mazzo, quante hanno **passato il primo taglio** del loro
torneo. Il taglio è quello che il torneo ha avuto davvero, non un Top 8 uguale
per tutti: arrivare fra i primi otto riesce a metà della sala in un torneo da 16
persone e a uno su cento in uno da 800, e messi insieme i due numeri non dicevano
niente.

- Nei tornei di un giorno è la **top cut**, che sia una top 4, una top 8 o una
  top 16. La si riconosce dai turni a eliminazione, anche quando melee li chiama
  «Round 6», «Round 7» come quelli svizzeri.
- Nei tornei di due giorni è il **day 2**: chi gioca il primo turno dopo il day 1
  l'ha passato. Lo si riconosce dal primo turno in cui i giocatori accoppiati si
  riducono almeno della metà, perché i turni svizzeri ne perdono pochi alla volta
  e solo un taglio dimezza la sala. Non ci si fida del numero di turni dichiarato
  per il day 1, che a volte è sbagliato.
- Se mancano gli abbinamenti della fase finale, vale la top dichiarata nella
  struttura del torneo.

Non contano i tornei giocati solo a turni svizzeri, quelli ancora in corso e
quelli in cui il taglio prende più di metà della sala: lì passarlo non dice niente
del mazzo.

**Il metro non è 50% né 100%: è l'atteso.** Per ogni
iscrizione l'atteso è posti nel taglio diviso iscritti, cioè quanto spesso
passerebbe il taglio un mazzo qualsiasi in quel torneo: 8 posti su 60 iscritti
fanno il 13%, 64 posti di day 2 su 860 il 7%. La media sulle iscrizioni del mazzo
dice quanto doveva passarne lui, nei tornei in cui è stato portato davvero. Un 20%
con un atteso del 13% è ottimo; lo stesso 20% con un atteso del 30% è sotto,
perché vuol dire che il mazzo è stato portato soprattutto in tornei piccoli e lì
ha fatto meno di chiunque altro.

**Il numero in grande è quante volte l'atteso.** È la percentuale di tagli
passati divisa per l'atteso: **1×** vuol dire che il mazzo passa il taglio quanto
un mazzo qualsiasi negli stessi tornei, sopra fa meglio, sotto fa peggio. I due
esempi di prima fanno 1,5× e 0,7×. È l'unico numero che si legge allo stesso modo
in un torneo da 16 persone e in uno da 800, ed è quello per cui la colonna si
ordina: così un mazzo portato solo in tornei piccoli non sale in cima solo perché
lì il taglio è largo, e l'ordine si vede a colpo d'occhio.

Sotto c'è da dove viene: la percentuale di tagli passati con il suo atteso, poi la
grezza e il numero di iscrizioni su cui poggia. La percentuale è smussata **verso
il proprio atteso**, con lo stesso metodo delle vittorie: con poche iscrizioni
resta vicina a quello che ci si aspettava, quindi il numero in grande resta
vicino a 1×, e se ne stacca man mano che le prove si accumulano. Un mazzo con una
o due iscrizioni può comunque finire in alto se le ha passate in tornei grandi:
il grigio e il numero di iscrizioni dicono quanto poco c'è dietro.

> **Attenzione**: con *Su quali mazzi* diverso da **tutti** questa colonna perde
> senso. Restano solo le iscrizioni che hanno fatto il taglio, quindi numeratore
> e denominatore coincidono.

### Com'è fatto il campo

Sopra la tabella, chiuso, un riquadro dice in una riga il gruppo che si
discosta di più: *«Base con abilità, portata dal 49.7% del campo, vince il 55.3%
dei tornei, +5.5»*. Aperto — *Vedi tutti i gruppi* — raggruppa **tutto il campo**
e, per ogni gruppo,
mette una accanto all'altra due letture: quanto quel gruppo **viene portato** e
quanto **arriva a vincere**. La barra è la prima, la tacca verticale sulla stessa
riga è la seconda; il numero colorato a destra è la distanza fra le due. Sopra lo
zero vuol dire che quel gruppo vince più spesso di quanto viene giocato.

È una cosa che la classifica non può dire. Ogni archetipo è qualche punto
percentuale del campo, quindi un'abitudine condivisa da un terzo della sala —
tutti su una base semplice, tutti su un leader con il Force — non si vede finché
il campo non viene raggruppato per quella.

Due raggruppamenti, e il primo è quello che la gente discute davvero.

**Basi**, in tre categorie e non due, perché tre sono le scelte di costruzione:

- **Base semplice** — solo punti ferita, nessun testo. È la base generica di un
  aspetto, quella che dà il nome all'archetipo quando non c'è altro da dire.
- **Base Force** e **base splash** — sono comuni e generiche come le semplici, ma
  portano l'azione epica fissa che tutto il set condivide: quelle di *Legends of
  the Force* danno accesso al Force, quelle di *Lords of the Ash* a uno splash
  d'aspetto. Costano punti ferita in cambio: 30 la semplice, 28 la Force, 27 la
  splash.
- **Base con abilità** — le rare e le speciali, quelle con un testo proprio:
  *Data Vault*, *Energy Conversion Lab*, *Tarkintown*. Lì la base **è**
  l'archetipo.

Un gruppo che in quell'ambito non esiste non compare: un set che non ha stampato
basi splash non ha quella riga, ed è la verità su quel set. *Base non
riconosciuta* raccoglie le iscrizioni in cui la base non si è risolta a nessuna
carta.

**Leader** divide per il **tratto Force sul leader**, che è una cosa diversa
dalle basi Force nonostante il nome condiviso: qui si guarda la carta del leader.

Accanto a ogni riga, dove l'ambito ha un periodo precedente, c'è anche di quanto
è cambiato **il portato** rispetto a quello — e il periodo precedente è quello
definito dai ban, non "trenta giorni fa", perché è l'unico confronto che non
scavalca un cambio di carte legali.

Le percentuali di vittoria di questo riquadro **non sono smussate**, unica
eccezione nel sito: i gruppi sono l'uno il campo dell'altro, e avvicinarli alla
media comune vorrebbe dire cancellare la differenza che si sta guardando.

Terra contro spazio non c'è, e non è una dimenticanza: un mazzo non è terrestre o
spaziale, lo sono le sue unità, ed è una domanda sulle carte.

## Confronto fra due ambiti

«Com'era prima del ban e com'è dopo», «l'Europa gioca come il Nord America».
Ogni altra pagina risponde su una fetta sola dell'archivio; questa ne prende due
e mostra la distanza.

Si apre già con una risposta: il periodo che si è appena aperto contro quello
prima, nel formato predefinito. Da lì ogni lato è un **ambito normale con la sua
barra dei filtri** — set, formato, paese, tipo, date, piazzamento — quindi non
c'è niente di nuovo da imparare per fare una domanda nuova. *Scambia i due lati*
inverte prima e dopo.

Per ogni mazzo: la quota da una parte, la quota dall'altra, e lo spostamento, con
una barra disegnata **da metà** — a destra chi è cresciuto, a sinistra chi è
calato. Una barra che partisse da zero farebbe puntare nella stessa direzione chi
ha raddoppiato e chi si è dimezzato. Accanto, le due percentuali di vittorie e la
loro differenza.

Un mazzo che manca da un lato vale **zero di quota** ma **non ha percentuale di
vittorie**: non è stato giocato, non è che abbia perso. Sono due cose diverse e
la pagina le tiene distinte.

Vale anche qui la scelta di *Raggruppa per*: il confronto per aspetti dice se un
ban ha spostato un colore, quello per archetipi quali liste si sono mosse.

## Prepara un torneo

Dalla pagina Meta, il pulsante **Prepara un torneo**. Risponde alla domanda che ci
si fa la settimana prima di un evento: *contro il campo che mi aspetto, cosa
rende, e come se la cava il mio mazzo?*

**Il campo che ti aspetti.** Parte dal meta dell'ambito scelto con la barra dei
filtri — set, formato, livello dell'evento, date — pesato per rilevanza: i primi
dieci mazzi uno per uno, gli altri in una riga sola, *Resto del campo*. Ogni quota
si cambia a mano, in percentuale del campo: «mi aspetto un quinto della sala su
Lando» è 20. La crocetta toglie un mazzo che non ti aspetti, *Aggiungi un mazzo
al campo* ne mette uno che pensi di trovare, e il resto del campo riempie quello
che avanza in proporzione alla sua rilevanza. Togliendo la spunta *Conta il resto
del campo* restano solo i mazzi nominati; se le loro quote non arrivano a cento,
o la superano, vengono riscalate e accanto si legge quanto conta davvero
ciascuno. *Torna al campo del meta* annulla tutto.

**Il campo di un paese.** Il meta di un paese può essere diverso da quello del
mondo: un mazzo che altrove è fra i più giocati lì magari non lo porta nessuno.
Nella casella *Campo di un paese* si sceglie un paese, e le quote del campo si
leggono soltanto dai suoi tornei, con gli altri filtri dell'ambito (set,
formato, periodo, livello), pesate per rilevanza come sopra. Il resto della
pagina non cambia fonte: i matchup, la Vittorie % di ogni mazzo e l'elenco dei
mazzi nella tabella vengono ancora da tutto l'ambito. È voluto. I tornei di un
solo paese sono troppo pochi per dire come va un matchup, e un mazzo che lì non
gioca nessuno non avrebbe nessun record, eppure potrebbe essere proprio quello
da portare. Per leggere il campo italiano con i matchup di tutto il mondo,
quindi, si sceglie Italia in questa casella e **nessun paese nella barra dei
filtri**: un paese scelto lì restringe anche i matchup. Quando nella barra c'è un
paese, sotto la casella compare un avviso con il pulsante *Usa i matchup di tutto
il mondo*, che toglie il paese dalla barra e lo mette nella casella.

Sotto la casella si legge da quante iscrizioni e quanti mazzi viene il campo.
Con poche iscrizioni le quote sono indicative — un mazzo portato da un paio di
persone pesa già parecchio — e conviene correggerle a mano con quello che si sa
della propria zona. Se nell'ambito non c'è nessun torneo in quel paese il
campo resta vuoto e ogni mazzo vale la sua Vittorie %: si allarga l'ambito o si
aggiungono i mazzi a mano. Cambiando paese, le quote scritte a mano ripartono
dal meta del nuovo paese.

**Cosa rende contro questo campo.** Per ogni mazzo dell'ambito, **Contro il campo
%** è la percentuale di vittorie attesa contro il campo scelto: i suoi matchup,
ognuno pesato per la quota dell'avversario nel campo. È la stessa formula delle
*vittorie sul meta*, con il tuo campo al posto di quello dell'ambito. **Si legge
contro la Vittorie % dello stesso mazzo**, che è nella colonna accanto: lo
**Scarto** dice quanto questo campo lo favorisce (in positivo) o lo penalizza (in
negativo). *Campo incontrato* è la parte del campo contro cui il mazzo ha
davvero giocato: dove è bassa, la percentuale attesa poggia soprattutto sul suo
rendimento generale. I mazzi con pochi match sono nascosti all'inizio — la soglia
è la stessa dei numeri grigi — e si mostrano con un clic.

**Perché spesso la classifica somiglia a quella delle Vittorie %.** Un matchup
sposta la previsione solo in proporzione a quanto pesa l'avversario nel campo, e
ogni matchup conta solo per quanto è provato: finché due mazzi si sono
incontrati poche volte, lo scarto osservato viene quasi tutto attribuito al
caso. In un meta vario, dove ogni mazzo è una piccola fetta della sala, lo
Scarto resta quindi piccolo e in testa restano i mazzi che vincono di più in
generale. Non è un difetto: vuol dire che nessun mazzo ha matchup abbastanza
netti, e abbastanza provati, da recuperare una percentuale generale più bassa.
Lo Scarto si allarga, e la classifica cambia davvero, quando il campo è
concentrato — uno o due mazzi che fanno una grossa parte della sala, come nelle
prime settimane di un set o in un negozio dove tutti giocano la stessa cosa — e
quando il set è in giro da abbastanza tempo perché i matchup abbiano tante
partite alle spalle. Anche dove la classifica non cambia, il pannello del tuo
mazzo dice contro chi perdi punti, che è quello su cui prepararsi.

**Il tuo mazzo contro il campo.** Scegliendo un mazzo, dalla casella o cliccando
il nome nella tabella, compare un matchup per ogni avversario nominato: la sua
quota, il record, la percentuale grezza, quella **attesa** e l'**Effetto**, cioè
di quanti punti quell'avversario sposta la percentuale contro il campo — la sua
quota per lo scarto del matchup dal solito. Sommando alla Vittorie % del mazzo
tutti gli effetti, resto del campo compreso, si ottiene esattamente la
percentuale contro il campo. Un matchup con pochi match conta poco, uno mai
giocato conta come il solito: dove non c'è prova che il mazzo vada meglio o
peggio, si legge che fa quello che fa di solito. *Carte contro* apre la pagina
del mazzo già filtrata sulle partite contro quell'avversario, con le carte che
rendono di più in quel matchup.

**Le tue partite su Karabast.** In fondo alla pagina si carica l'export delle
partite di un tuo mazzo su Karabast: nella pagina del mazzo su Karabast, il
pulsante di download sopra la tabella degli avversari scarica un CSV con le
vittorie e le sconfitte contro ogni leader e base incontrati. Karabast non
conserva altro — né date, né chi ha iniziato, né le singole partite — e somma
tutte le partite giocate con quel mazzo, anche se nel frattempo la lista è
cambiata. Il file resta nella pagina e non viene salvato: quando hai giocato
ancora, lo scarichi e lo carichi di nuovo.

Ogni partita è letta contro l'avversario che avevi davanti. **Un mazzo medio** è
quanto vincerebbe un mazzo qualsiasi dei tornei contro gli stessi avversari,
nello stesso numero di partite: contro un avversario vince quello che
l'avversario perde nei tornei dell'ambito. I tornei si giocano al meglio di tre,
mentre Karabast conta partite singole, che stanno più vicine al pari; per questo
la percentuale dell'avversario viene riportata a partite singole prima del
confronto. Il **Margine** è la differenza fra le tue vittorie e quelle di un
mazzo medio, con l'intervallo in cui può cadere per caso con quel numero di
partite. Se tutto l'intervallo sta sopra lo zero, nelle tue mani il mazzo batte
questi avversari più di un mazzo medio; se comprende lo zero, le partite sono
ancora troppo poche per dirlo. Va letto così, e non contro il 50%, perché su
Karabast gli avversari capitano: aver trovato soprattutto mazzi deboli gonfia la
percentuale grezza, e il mazzo medio ne tiene conto. Le partite contro mazzi che
nell'ambito non hanno match restano fuori dal confronto, e la pagina dice quante
sono.

Il margine misura te con quel mazzo contro chi è online su Karabast, non contro i
giocatori di un PQ: dice che il mazzo funziona nelle tue mani, non che farebbe
meglio di un altro mazzo nelle stesse mani. Per quella domanda c'è la tabella
*Cosa rende contro questo campo*. Se scegli il tuo mazzo nel pannello sopra, il
report aggiunge i suoi numeri nei tornei, quando ne ha: la percentuale contro il
campo e il record contro ogni avversario che hai incontrato.

**Da provare** elenca i mazzi del campo che hai incontrato meno della metà delle
volte che la loro quota farebbe aspettare: un mazzo che fa un decimo del campo,
su cinquanta partite, l'avresti dovuto trovare cinque volte. Restano fuori i
mazzi che in quelle partite ti aspetteresti di incontrare meno di due volte,
perché non averli trovati è normale. **Campo incontrato** è la parte del campo
che hai affrontato almeno una volta. Nelle **partite per avversario**, lo
**scarto** è quante partite hai vinto in più o in meno di un mazzo medio contro
quell'avversario, e *da allenare* segna quelli contro cui sei indietro di almeno
una partita intera: con poche partite per avversario è un indizio, non una
prova.

Tutto quello che si sceglie — ambito, paese del campo, campo, mazzo — sta
nell'indirizzo, tranne le partite di Karabast, che restano solo nella pagina:
una preparazione si manda a un compagno di squadra e si apre identica.

## Meta nel tempo

Le stesse voci della classifica, tagliate per settimana o per mese, per vedere
chi sta salendo e chi sta scendendo. La classifica dice cos'è forte; questa dice
cosa si sta muovendo.

**Quattro metriche** — quota di meta, percentuale di vittorie, Taglio e numero
di mazzi — di cui due disegnate salvo diverso ordine; si spuntano
e si tolgono, e la scala di ciascuna è condivisa fra tutti i mazzi, così le forme
dei grafici si confrontano davvero. La quota è
calcolata sul periodo (denominatore: le iscrizioni di quella settimana), non
sull'intervallo intero, così resta confrontabile mentre la partecipazione cresce.

**Un punto è una settimana intera, dal lunedì alla domenica**, e l'etichetta ne
scrive l'intervallo (`10–16 ago`). Scritta come data singola veniva letta come
l'ultimo giorno in cui il mazzo si era visto: un mazzo giocato il venerdì e il
sabato sembrava fermo al lunedì prima. Vale anche per la riga *Settimana più
recente con dati* in cima a ogni scheda, e per la riga sotto i due grafici, che
dice per esteso da quale settimana a quale settimana arrivano.

**La settimana in corso non compare finché non è finita.** Aperta contiene solo
i tornei importati fino a quel momento — spesso un paio di giorni — e messa in
fondo a un grafico fa terminare in picchiata la linea di ogni mazzo del formato.
L'ultimo punto di ogni grafico è quindi sempre una settimana conclusa.

**Due schede per riga da computer, una da schermo stretto.** Affiancate se ne
confrontano due senza scorrere, che è il senso di avere tanti grafici uguali;
sotto quella larghezza tornano una per riga, perché i due grafici di una scheda
tengono un rapporto fisso fra larghezza e altezza e in una colonna stretta una
settimana di movimento sarebbe un paio di pixel.

**Si possono scegliere gli archetipi** invece di prendere i primi per rilevanza:
fino a sei, cercandoli per nome. Senza, la pagina mostra i primi della
classifica, che è la risposta giusta finché la domanda è «cosa si sta muovendo» e
quella sbagliata quando la domanda è «come sta andando il mio mazzo».

La percentuale di vittorie è **smussata**, come nella classifica. Una settimana è
una frazione dei dati dell'intervallo intero, quindi quasi tutte starebbero sotto
qualunque soglia onesta per una percentuale grezza: lasciandole fuori i grafici
restavano quasi vuoti e la cifra in cima rimaneva ferma a settimane indietro.
Il Taglio è disegnato come nella classifica, in volte l'atteso, con la riga a 1×
come riferimento: una settimana con un torneo di due giorni ha un taglio più
stretto per tutti, e in percentuale sembrerebbe un crollo del mazzo. Anche quello
di una settimana è smussato, quindi resta vicino a 1× finché le prove sono
poche. Passando sopra a un punto si legge anche la grezza delle vittorie, e sul
Taglio la percentuale e l'atteso di quella settimana.
L'ordine dei mazzi è quello della classifica.

**Un buco nella linea è un'assenza, non uno zero**: la linea si interrompe invece
di tuffarsi sul fondo e risalire, che racconterebbe un crollo mai avvenuto. Una
settimana isolata fra due assenze si disegna come un punto solo.

La scala della quota di meta **arriva sempre al 15%**, la stessa soglia a cui si
riempie la barra nella classifica. Così un grafico qui e una barra là hanno la
stessa altezza, e due
visite a distanza di una settimana disegnano lo stesso mazzo alla stessa quota.
Un mazzo che supera il 15% allunga la scala, non viene tagliato.

## Nel meta, dalla pagina di una carta

Il rovescio della classifica: presa una carta, **chi la gioca**. È la domanda che
pone un set nuovo, quando nessuno sa ancora in quali gusci finirà.

Non è più una pagina a sé. Stava su *Utilizzo carta*, dove bisognava prima
scegliere una carta da un menu, e rispondeva esattamente quello che risponde la
pagina della carta — due pagine per una domanda sola. Ora è la parte bassa della
**pagina di una carta**, con la stessa barra dei filtri di prima; i vecchi
indirizzi `/meta/card?cardId=…` portano lì da soli.

In cima alla sezione, il riepilogo della carta su tutto l'ambito filtrato. Ogni
numero porta sotto di sé il conto da cui esce, così non serve tenere a mente i
denominatori.

*Quanto si gioca:*

- **Diffusione** — la quota sull'intero campo, con sotto i mazzi contati e il
  totale.
- **Archetipi che la giocano** — su quanti ce ne sono nell'ambito. Distingue la
  carta che sta ovunque da quella che sta in un guscio solo.
- **Copie per mazzo** — la media fra chi la gioca, sulle copie consentite.
- **Mazzi con il massimo di copie** — la quota di chi la gioca al numero massimo.
  Alta significa carta cardine; bassa, con una media bassa, significa scelta a
  una copia.

*Come vanno i mazzi che la giocano:*

- **Vittorie con la carta** — le partite vinte dai mazzi che la giocano.
- **Vittorie senza la carta** — le partite vinte dai mazzi degli **stessi
  archetipi** che non la giocano. È il confronto giusto: contro la media di tutto
  il campo si misurerebbero gli archetipi, non la carta.
- **Scarto fra le due** — vittorie con la carta meno vittorie senza, in punti
  percentuali.
- **Passa il taglio** — quante volte l'atteso passano il primo taglio del loro
  torneo le iscrizioni con quella carta: 1× è quanto un mazzo qualsiasi negli
  stessi tornei. Accanto ci sono le iscrizioni che l'hanno passato, la
  percentuale e l'atteso. Vedi *Come leggere il Taglio*: le regole su quali
  tornei contano valgono anche qui.

**Lo scarto è quasi sempre positivo, e non è un segnale.** Dentro un archetipo,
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

Poi la tabella, un archetipo per riga: quanto è diffusa (`Diffusione`), in quante
copie medie, la percentuale di vittoria dei mazzi che ce l'hanno
(`Vittorie con`), quella dei mazzi dello stesso archetipo che non ce l'hanno
(`Vittorie senza`) e lo `Scarto` fra le due.

Lo scarto di riga è colorato solo quando **entrambi** i gruppi hanno abbastanza
mazzi: un +40 contro l'unico mazzo dell'archetipo che l'ha lasciata fuori è un
fatto su quel mazzo, non sulla carta.

### Il prezzo

Accanto al nome della carta compare il prezzo di una copia, con il mercato da
cui viene e **il giorno a cui il prezzo si riferisce**. Entrambe le informazioni
sono parte del numero: un prezzo senza mercato e senza data non è un prezzo.

La data è quella in cui il mercato è stato misurato, non quella in cui l'abbiamo
scaricato: la fonte pubblica una volta al giorno, quindi un import del mattino
porta i valori del giorno prima. Per questo il grafico può fermarsi a ieri anche
subito dopo un import.

I prezzi arrivano da **TCGplayer** e sono quindi rilevati sul mercato
statunitense, ma vengono mostrati **in euro**, convertiti al cambio ufficiale
BCE del giorno in cui li leggi.

Il cambio usato è sempre quello di oggi, anche per i punti vecchi del grafico:
così la linea racconta il prezzo della carta e non i movimenti dell'euro. Nel
mese scorso il cambio si è mosso dell'1,65%, mentre una carta nello stesso
periodo è passata da 1,40 a 0,22 dollari — la seconda è la storia che interessa.
Resta comunque un mercato estero: serve a confrontare due carte fra loro, non a
preventivare un acquisto in Italia. In Europa i rapporti fra le carte sono simili
ma i valori assoluti no: servono a capire se una lista è cara o economica, non a
fare la spesa.

Hanno il prezzo anche le carte dei set promo: promo settimanali, convention,
judge, prerelease, premi dei tornei. Quando manca, il motivo è quasi sempre lo
stesso e non dipende da noi: quella stampa esiste nel listino ma non ha mai avuto
una quotazione, perché nessuno l'ha messa in vendita di recente. Succede
soprattutto per i premi più rari — il *champion* o il *finalist* di una carta che
il *top 8* invece ce l'ha. Le uniche altre assenze sono i gettoni (esperienza e
scudo), che non si vendono separatamente.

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

Il secondo campo si chiama **Base**, non *archetipo*: l'archetipo è la coppia
leader + base, e chiamare *archetipo* metà della coppia diceva il falso. Quello
che chiede però resta la base **come la legge il resto del sito**: si scrive
*Vigilance*, *Vigilance Force*, *Vigilance Splash* o il nome di una base rara
come *Security Complex*. È la stessa lettura del resto del sito — le basi comuni
di ogni aspetto non fanno nulla se non reggere i danni, quindi il mazzo è
identificato dal suo aspetto, mentre una base rara dà il nome all'archetipo.
Chiedere una base comune per nome darebbe solo chi ha registrato quella carta
invece di tutti i mazzi di quell'aspetto.

Sotto leader e base ci sono **Contiene la carta** e **Non contiene la carta**:
lasciano solo le liste che giocano una carta nel mazzo principale, o quelle che
non la giocano, con qualunque stampa della carta. È il modo di vedere le liste
vere dietro lo scarto di una carta sulla pagina dell'archetipo, e chi ci ha
vinto. Sopra la tabella c'è sempre il **record delle liste filtrate**, tutte
insieme: quante sono, vittorie, sconfitte e pareggi, e la percentuale di match
vinti. È grezza, perché sono quelle liste e non una stima del mazzo: si legge
contro il 50%, e su poche liste dice poco — è l'elenco a cui guardare, non il
numero.

Per ogni riga: il mazzo, il giocatore, il torneo con paese e data, il formato, il
piazzamento sul totale dei partecipanti e quante carte ha la lista. **Tre cose
cliccabili, non una**: il mazzo apre la lista intera con la curva dei costi e il
costo in denaro, il giocatore apre la sua carriera, il torneo apre l'evento.

**Compaiono solo le iscrizioni con una lista pubblicata.** Chi non l'ha resa
pubblica è comunque contato nel meta e nei tornei — lì è il numero *Mazzi
mancanti* — ma qui sarebbe una riga che non si può aprire.

Da telefono ogni lista diventa una scheda: mazzo, giocatore, evento,
piazzamento sul totale e formato, senza niente da trascinare di lato. Anche qui
giocatore ed evento sono collegamenti a sé.

In cima alla lista aperta c'è la stessa riga: chi l'ha portata, come ha chiuso
sul totale dei partecipanti, a quale evento, in che formato e in che data. Una
lista senza niente di tutto questo attaccato è un mucchio di carte anonimo.

Accanto ci sono leader e base, con le loro immagini, e la base è quella che il
giocatore ha davvero giocato: la carta, non l'aspetto. Sotto compare *conta come
Vigilance*, o qualunque sia l'archetipo, perché è così che quel mazzo entra
nelle classifiche. Le due cose sono diverse apposta. Le basi comuni di ogni
aspetto non fanno nulla se non reggere i danni, quindi per confrontare i mazzi
valgono tutte come il loro aspetto — ma dietro *Vigilance* stanno quattordici
basi diverse in un set solo, e quale hai scelto è parte del mazzo, non un
dettaglio. Dal set HMW in poi lo è ancora di più, perché ci sono carte che
guardano il mondo della base.

### Gli aspetti che restano nel mazzo

Sotto la lista c'è un riquadro con la **distribuzione degli aspetti**: quante
copie, di quelle che il mazzo contiene, portano ciascun aspetto. Serve alla
domanda che si fa al tavolo quando una carta viene presa dal mazzo e bisogna
indovinarne l'aspetto: la risposta più probabile è scritta lì, con la sua
percentuale.

Tre cose da sapere per leggerlo senza sbagliare.

Si contano le **copie**, non i nomi: tre copie della stessa carta sono tre
occasioni che sia lei a uscire, e un mazzo non è un elenco di titoli.

Le percentuali **sommano oltre cento**, ed è voluto. Una carta con due aspetti
conta in entrambi, perché la domanda non è quale sia il suo aspetto ma se abbia
quello che stai per dire — e nominare una delle due metà è comunque indovinare.

Le carte **senza aspetto** hanno una riga tutta loro. Sono quelle che fanno
fallire la scommessa, e nasconderle gonfierebbe ogni altra percentuale.

Conta solo il mazzo principale: il sideboard, durante la partita, nel mazzo non
c'è. Leader e base non entrano nel conto perché non sono carte del mazzo, ma
sono ciò che ne decide gli aspetti, e infatti stanno lì accanto.

Lo stesso riquadro c'è nella pagina di un archetipo, e lì i numeri sono la
**lista media** di quell'archetipo, non la somma di tutte: è dichiarato sotto il
riquadro, perché una media letta come totale è un numero sbagliato.

### In cosa questa lista si discosta dal suo archetipo

Accanto agli aspetti, un riquadro dice cosa questa lista fa di diverso dalle
altre dello stesso archetipo, e lo dice in due elenchi.

**Scelte di questa lista**: carte che meno di un terzo delle altre gioca. Sono
le decisioni di chi l'ha costruita, il motivo per cui vale la pena aprirla.

**Copie diverse dal solito**: carte che ci sono, ma in un numero diverso da
quello che la maggioranza gioca — due dove quasi tutti ne mettono tre. Non è né
una scelta rara né un'assenza, ed è spesso l'unica differenza vera fra una lista
vincente e le altre. Il confronto è con il numero che *la maggioranza* gioca,
non con la media: una carta giocata in tre da metà delle liste e in una
dall'altra metà fa media due, e due è quello che non gioca nessuno.

**Di solito c'è, qui manca**: carte che almeno l'80% delle liste gioca e che
questa non ha. Una sola di queste righe dice più di venti carte uguali a tutte
le altre.

Le due soglie sono le stesse che la pagina dell'archetipo usa per dividere le
carte in *fondamentali*, *comuni* e *flessibili*: se due pagine dicessero
"solito" intendendo cose diverse, sarebbe peggio che non dirlo.

Il confronto è con **le altre liste dello stesso archetipo, nello stesso set e
formato** del torneo di questa lista, e **mai con la lista stessa**: contata
dentro, una carta che gioca solo lei sembrerebbe giocata da qualche lista. Una
carta che nessun'altra lista gioca porta scritto *solo questa lista*; se la
lista è l'unica del suo archetipo in quel set, il riquadro lo dice invece di
confrontarla con niente.

Accanto al titolo c'è su quante liste il confronto è fatto. Se sono poche, il
confronto vale poco, ed è per questo che il numero è scritto invece che
sottinteso.

Nel sideboard, accanto a ogni carta, c'è quante liste dell'archetipo la tengono
lì. Un sideboard è fatto di risposte, e quanto una risposta sia comune è metà di
quello che dice: la carta che hanno tutti è il piano condiviso, quella che ha
solo lui è la sua lettura del campo.

Di ciascun elenco si vedono le poche righe che contano davvero — le scelte più
rare e le assenze più clamorose — e sotto è scritto quante altre ce ne sono. Una
lista può contenere trenta carte che l'archetipo di solito lascia fuori, e
trenta righe non sarebbero più un confronto: sarebbero una seconda decklist.

Sotto quella riga c'è il **percorso**: turno per turno, contro chi ha giocato,
con quale mazzo, e come è finita — vinta, persa o pareggiata, con il punteggio
delle singole partite accanto. Il nome dell'avversario apre la *sua* lista,
quindi da un mazzo si arriva a quello che l'ha battuto in un click. In cima al
riquadro c'è il bilancio complessivo.

Serve a leggere un piazzamento per quello che è: 4-2 contro sei avversari di
metà classifica e 4-2 contro sei mazzi da Top 8 sono lo stesso record e non la
stessa prestazione. Un turno segnato *Bye* non è stato giocato, e nel bilancio
conta come vittoria perché così lo conta il torneo.

**Il percorso manca quando l'evento non ha pubblicato gli abbinamenti.** Alcuni
tornei rendono note solo le classifiche: la lista c'è, il piazzamento anche, ma
non esiste da nessuna parte chi ha incontrato chi, e il riquadro semplicemente
non compare.

### Cosa è successo alla lista

Sopra le carte, quando c'è qualcosa da dire, compare una riga che spiega **che
fine ha fatto la lista** — senza doverla aprire su melee per capirlo.

Sono quattro situazioni diverse, e prima si assomigliavano tutte perché il
risultato a schermo era lo stesso, cioè niente carte.

- **Completa**: le carte trovate coincidono con quelle che melee dichiara. È il
  caso normale e non viene scritto nulla.
- **Non valida**: melee ha rifiutato la lista perché non rispettava le regole
  dell'evento. Il mazzo conta nel meta e negli scontri — il giocatore quel
  torneo l'ha giocato — ma le sue carte restano fuori dalle statistiche di
  utilizzo.
- **Letta in parte**: abbiamo trovato meno carte di quante melee ne dichiari.
  Conserva l'archetipo, ma non entra nei conteggi sulle carte: ogni carta
  mancante verrebbe contata come una scelta di non giocarla, e abbasserebbe
  tutte le percentuali di inclusione di quell'archetipo.
- **Non pubblicata**: il giocatore non ha mai caricato la lista. Non c'è niente
  da leggere.

I nomi delle carte sono sempre quelli **della tua lingua**, anche quando la
lista è stata registrata in un'altra: il testo originale di chi l'ha scritta
resta leggibile passandoci sopra il mouse, perché è quello che spiega perché una
riga eventualmente non si è risolta.

## Importare una lista

*Importa una lista*, nel menu delle carte, legge una lista incollata. Vanno bene
il **JSON di swudb**, il **testo a sezioni** (Leader, Base, Deck o Main,
Sideboard, con un numero e un nome per riga) e anche **righe senza sezioni**:
in quel caso leader e base si riconoscono dal tipo della carta. Non serve un
account.

La lista viene **confrontata con le liste dello stesso archetipo**, nello stesso
ambito con cui si apre la pagina del meta. In cima c'è l'archetipo riconosciuto,
su quante liste si regge il confronto e quanto vince. Se nell'espansione scelta
quell'archetipo **non ha liste** — una lista di un meta passato — il confronto
passa da solo all'**ultima espansione in cui è stato giocato**, e la pagina dice
quale. Poi ogni carta porta un
segno di come sta nel suo archetipo:

| Segno | Cosa vuol dire |
| --- | --- |
| **pilastro** | la gioca almeno l'80% delle liste |
| **comune** | la gioca almeno un terzo delle liste |
| **scelta rara** | la gioca qualcuno, meno di un terzo |
| **mai giocata** | nessuna lista dell'archetipo, in ambito, l'ha nel main |

Accanto ci sono la quota di liste, **di solito N** quando il numero di copie
che ha reso di più è diverso dal tuo, e i punti di vittoria rispetto a chi non
la gioca, letti come nella lista automatica. *Mai giocata* non è un giudizio: è
una carta su cui il meta non ha ancora una risposta.

Sotto ci sono **le carte che quasi tutte le liste giocano e questa no**, i
**matchup dell'archetipo** (i migliori e i peggiori fra quelli con almeno cinque
match), gli eventuali problemi della lista (manca il leader, il main ha meno
carte di quante ne chiede la base — 50, o quelle di Data Vault e delle altre
basi che spostano il numero — una carta compare più di tre volte) e, con un
account, **quanto ne hai
già**, come sotto la lista automatica.

### Le mie liste

Con un account, una lista importata si **salva**: resta in *Le mie liste*, ed è
**privata**. Ogni volta che la riapri il confronto è rifatto sul meta di quel
giorno, non su quello del giorno in cui l'hai salvata. Una lista non si
modifica carta per carta: si **sostituisce** incollando la versione nuova, che è
come la consegnano tutti gli strumenti di deckbuilding.

**Crea un link** la rende visibile a chi ha il link, senza account e senza il
tuo nome: vede la lista e il suo confronto, e se ha un account anche quanto di
quella lista possiede lui. **Ritira il link** lo disattiva subito; se lo crei di
nuovo, il link è un altro, quindi quello vecchio non torna a funzionare. I link
condivisi non finiscono nei motori di ricerca.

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

### Come contare, e a che grana

Come la classifica, anche questa pagina si guarda in più modi, e la scelta sta
nell'indirizzo.

**Raggruppa per** sono gli stessi sei assi della classifica. La matrice per
archetipo è trecento righe per trecento colonne e va cercata; **quella per
aspetto è quattro per quattro e sta in uno schermo**, ed è la forma di questa
pagina che si legge senza sapere già cosa si cerca.

**Conta** sceglie l'unità: **match** o **partite**. Un match lo vince chi prende
più partite, quindi le due cose non dicono la stessa cosa apposta — un mazzo che
vince i suoi match 2-1 e perde 0-2 sta sopra la media sui match e sotto sulle
partite. Quale delle due serve dipende da cosa stai decidendo: i match sono come
si vince un torneo, le partite quanto è larga la differenza.

**Percentuale o record** decide cosa c'è scritto nella casella: la quota, con il
record sotto, oppure il record da solo. Le celle restano grigie sotto la stessa
soglia in tutti e quattro i modi, e **la soglia è sempre sui match**: un match è
un match che si sia chiuso in due partite o in tre.

Righe e colonne seguono l'ordine della classifica, così le due pagine si leggono
allo stesso modo. La griglia scorre in entrambe le direzioni con intestazioni
fisse.

**Da telefono si apre su un mazzo solo.** La colonna dei mazzi e quella del
totale si prendono metà schermo, e di celle ne resterebbero tre alla volta su
qualche centinaio di colonne: trovare una coppia vorrebbe dire scorrere in due
direzioni senza più un'intestazione in vista. Si scrive quindi **il tuo mazzo** e
si ottiene la sua riga come elenco, dal matchup migliore al peggiore, con quelli
troppo scarni di dati in fondo.

La griglia intera resta comunque a portata: i due pulsanti in cima — *Un mazzo* e
*Griglia intera* — passano dall'una all'altra, perché a volte la domanda non è su
un mazzo solo.

**Da telefono la griglia è disegnata più grande**, non più fitta: la colonna dei
mazzi perde i nomi e tiene l'illustrazione, quella del totale si stringe, e tutto
lo spazio guadagnato va nelle celle — percentuale più grande e il record su una
riga sola invece di tre. Si scorre di lato in ogni caso; quello che cambia è se
il numero a cui si arriva si legge a distanza di braccio.

## Tornei

**In cima ci sono i prossimi quattro fine settimana.** Sono eventi *annunciati*,
non risultati: li raccogliamo da swu-competitivehub.com, che pubblica il
calendario, e li mostriamo **come li pubblica**. La riga in alto a destra è un
collegamento al loro elenco, e c'è per questo: se una città risulta nel paese
sbagliato — succede — l'errore è nella fonte e non lo correggiamo di nostra
iniziativa, perché sostituire il dato di qualcun altro con la nostra ipotesi è
peggio che mostrarlo com'è e dire da dove viene. Anche ogni singolo evento porta
il collegamento al proprio annuncio. Accanto alla data di ogni weekend
c'è quanti di quegli eventi sono già arrivati sul nostro registro, e una spunta
segna quali: la differenza fra annunciato e importato è l'unica cosa che questa
sezione dice e che l'elenco sotto non può dire. Segue il formato e il paese che
hai scelto nei filtri; set e data no, perché un evento che non si è ancora
giocato non ha un set e le date sono il calendario stesso. Un evento cancellato
sparisce dal calendario perché sparisce dal loro.

Sotto, l'elenco degli eventi importati: data, tipo, formato, paese, giocatori, set e
**Mazzi mancanti** — quante iscrizioni non hanno una lista pubblicata. È il
termometro della qualità del dato di quell'evento: un torneo con molti mazzi
mancanti conta comunque nella presenza, ma dice poco sulle carte.

Nei tornei **Limited** la colonna è vuota, non a zero: lì il mazzo si costruisce
al tavolo dal pool, non esiste una lista da pubblicare, e il conteggio segnerebbe
mancanti tutte le iscrizioni di ogni evento.

Aprendo un torneo: i dati dell'evento con il link a melee.gg, la **Classifica**
e una scheda per ogni round con tutti gli accoppiamenti. Da lì si arriva alla
lista di ogni giocatore, dove le carte sono raggruppate per tipo con la curva dei
costi.

La classifica è quella di melee, con un'eccezione: **chi ha fatto il taglio
finale è ordinato da come l'ha lasciato il tabellone**. Chi vince la finale è
primo, chi la perde secondo, poi chi è uscito in semifinale, poi ai quarti; fra
due usciti allo stesso turno decide la classifica. Serve perché melee ricalcola la
sua classifica solo quando l'organizzatore chiude l'evento, e fino ad allora
quella che pubblica è ferma al turno prima: in testa c'è la prima testa di serie,
anche se la finale l'ha vinta l'altro. I risultati delle partite invece ci sono
già, e sono quelli a dire chi ha vinto. Da qui dipendono il vincitore mostrato
nell'elenco, il piazzamento sulla scheda del giocatore e il filtro per
piazzamento. Chi non ha fatto il taglio tiene la posizione che gli dà melee.

Accanto al giocatore c'è il suo **record** nel torneo, V-S-P: match vinti,
persi e pareggiati, **taglio finale compreso**, quindi chi è andato avanti nel
tabellone ha più match di chi si è fermato agli svizzeri. Un bye conta come
vittoria, come lo conta il torneo. Il record va letto contro i turni dell'evento
e contro i pareggi, non da solo: fuori dal taglio la posizione la decidono i
punti, e un pareggio vale un punto contro i tre di una vittoria, quindi un 4-1-1
sta sopra un 4-2 e sotto un 5-1. Dove l'evento ha pubblicato la classifica ma
non gli abbinamenti, al posto del record c'è un trattino: i piazzamenti ci sono,
chi ha battuto chi no.

**Un torneo ancora in corso non ha un vincitore.** Gli eventi si importano
anche mentre si giocano, e la classifica che melee pubblica a metà giornata è
quella dell'ultimo round chiuso: chi è primo dopo il terzo turno di sei non ha
vinto niente. Finché su melee resta aperto anche un solo round, nell'elenco al
posto del vincitore c'è **In corso**. Nella pagina del torneo la classifica resta
visibile, ma con la scritta *Classifica provvisoria*, e sulla scheda del
giocatore e sulla pagina della lista al posto del piazzamento c'è di nuovo *In
corso*. Le partite già giocate contano subito nelle percentuali di vittoria,
perché sono risultati veri. I piazzamenti invece no: un evento in corso resta
fuori da conversioni, Top 8, vittorie di torneo, vincitori della settimana e
filtro per piazzamento. Quando melee chiude l'ultimo round, il primo import
successivo lo rilegge e il torneo entra in tutti questi conteggi.

Fra la classifica e i round ci sono tre schede che rispondono a quello che la
classifica non dice.

**Meta dell'evento**: com'era fatta la sala, **letta contro il campo**. In cima i
mazzi che qui erano più portati che nel resto del formato e quelli che erano meno
portati — il confronto è con tutte le iscrizioni dello stesso set, in tutti gli
eventi — e sotto l'elenco completo con quota, scarto, match vinti e miglior
piazzamento. Un elenco di archetipi con i loro conteggi sarebbe la classifica
detta con meno parole; lo scarto no, quello è la sola cosa che questa pagina può
dire e la classifica non può. Nei due elenchi in cima compaiono solo i mazzi che
almeno due persone hanno portato: uno solo è la scelta di quella persona, e in
percentuale è sempre il movimento più grande.

La percentuale di match vinti qui è **il record vero, non corretto**: in cinque o
otto turni non c'è niente da correggere, e il numero va letto come un record —
«ha fatto 3-1» — e non come il valore del mazzo, che è quello che dice la
classifica generale su migliaia di partite.

**Carte**: da una parte le carte che più liste hanno portato, dall'altra —
quella per cui vale la pena aprire la scheda — le stesse carte confrontate con
**tutte le liste dello stesso set e dello stesso formato**, in tutti gli eventi.
Lo scarto dice cosa quella sala ha portato che il resto del formato non porta. Il
confronto è a parità di set e formato perché sono quelli a decidere quali carte
si possono giocare; l'evento stesso resta dentro il campo di confronto, perché
toglierlo farebbe risultare anomalo un evento grande rispetto a un campo che in
buona parte è lui.

**Tabellone**: il taglio finale, dai primi incroci alla finale, con il vincitore
di ogni incrocio in evidenza e il punteggio a lato. C'è solo dove un taglio c'è
stato: lo riconosciamo dalla forma dei turni — l'ultimo un match, quello prima
due, poi quattro — e non dal nome, perché melee chiama quasi sempre i turni del
taglio «Round 9», «Round 10» come gli altri. Ogni nome apre la lista che quel
giocatore ha registrato.

Nella classifica e negli accoppiamenti **il nome del giocatore apre la sua
scheda** — negli accoppiamenti è l'unico posto in cui si incontra un avversario
che si potrebbe voler andare a guardare — e **leader e base aprono l'archetipo**.

Sulla lista compare anche il **Costo**: quanto costa possederla, leader e base
compresi, contando le carte non foil. Quando qualche copia non ha un prezzo il
totale lo dichiara — un totale a cui manca un terzo delle carte sembra
autorevole e non lo è. Valgono le avvertenze sul mercato dette in *Utilizzo
carta*.

## Ban e rotazioni

La storia del formato, e cosa ha fatto ognuno dei suoi capitoli. A sinistra la
cronologia: un annuncio per riga, con il giorno in cui **ha avuto effetto** — che
non è quello dell'annuncio — e le carte che ha toccato. Tre carte sospese insieme
sono un annuncio solo, non tre.

Ogni carta è mostrata con la sua figura e il suo sottotitolo, non solo col nome
che l'annuncio scrive: gli annunci dicono «Boba Fett», e di Boba Fett il gioco ne
ha stampati quattro come leader. La carta esatta è dichiarata nel registro con
set e numero, che è l'unica cosa che ne identifica una sola.

Oltre a ban, sospensioni, riabilitazioni e rotazioni, il registro segna l'**uscita**
di un set che entra nel pool senza aprire un set suo nelle liste dei tornei, come
Icons 2027 Edition a metà di Homeworlds: i tornei giocati dopo restano sotto
Homeworlds, e senza quella riga il set sembrerebbe un pool solo quando sono stati
due. La riga non ha una carta, ha il nome del set, e la sua data è il giorno da
cui le carte si possono usare nei tornei, non quello in cui il set arriva nei
negozi: i due possono distare una settimana, e i tornei giocati in mezzo sono
ancora del pool vecchio.

Cliccandone uno, a destra compare il **prima e dopo**. Il confronto non è «il
mese prima contro il mese dopo»: è il **periodo che quel cambiamento ha chiuso**
contro il **periodo che ha aperto**, cioè le uniche due finestre in cui le carte
legali non si sono mosse. Un numero fisso di giorni per lato si porterebbe dentro
qualunque altra cosa sia successa in quei giorni.

Per ogni archetipo la quota di prima, quella di dopo e i punti di scarto, in
ordine di quanto si è spostato. Un mazzo che prima non c'era è segnato come
*nuovo* invece di partire da zero, e uno che dopo non c'è più come *sparito*: «8%
partendo da niente» e «8% partendo da 8%» sono due frasi diverse.

L'indirizzo contiene l'annuncio che stai leggendo, quindi un confronto si può
mandare a qualcuno. Se il cambiamento è troppo recente — non c'è ancora un
periodo giocato dopo di lui — la pagina lo dice invece di inventare un confronto,
e si apre sull'annuncio più recente che un confronto ce l'ha.

## Giocatori

Lo storico personale, e la classifica. La lista si filtra per **nome, paese e
periodo**: questi tre tagliano il campo su cui la classifica è misurata senza
cambiare cosa viene misurato, e la scheda che si apre cliccando porta con sé gli
stessi filtri, quindi le due pagine dicono la stessa cosa. Per set o per formato
no, di proposito: quella sarebbe una domanda diversa su ciascuna delle due
pagine, ed è su `/meta` che ogni numero risponde al taglio per set.

Filtrando per paese si ottiene la classifica nazionale, che è il modo per cui
questa pagina esiste.

### Le colonne con cui si ordina

Sono tre, e si leggono come quelle della tabella del meta: il numero grande è
quello corretto, e sotto, in piccolo, c'è **su cosa poggia**.

**Match vinti %** è quella da cui partire. La percentuale grezza premia chi ha
giocato poco: tre match vinti su tre fanno 100%, e non dicono niente. Quella
mostrata avvicina alla media del campo chi ha poche prove e lascia quasi intatto
chi ne ha tante, con lo stesso metodo usato per gli archetipi. Sotto trovi la
grezza e quanti match la reggono: chi ha 152 match passa da 83,9% a 79,3%, chi ne
ha 319 passa da 76,6% a 74,8%. Più prove, meno correzione.

**Taglio** è quante volte l'atteso ha passato il primo taglio del torneo — la top
cut, o il day 2 nei tornei di due giorni — contato solo sui tornei che ne hanno
avuto uno vero: l'atteso è quanto spesso lo passerebbe chiunque negli stessi
tornei, quindi 1× è nella norma e 2× è il doppio. Sotto ci sono la percentuale,
smussata verso l'atteso come nella classifica, l'atteso stesso e il conto vero:
quanti tagli ha passato su quanti tornei con un taglio. La colonna si ordina per
il numero in grande.

**Eventi in positivo** è in quanti tornei ha vinto più match di quanti ne ha
persi, con sotto il conto. Distingue chi vince un torneo e poi sparisce da chi
arriva in fondo quasi sempre.

Dove al posto della percentuale c'è un trattino non significa zero: significa che
non c'è niente dietro quel numero — nessun match giocato, o nessun evento con un
taglio. Quei giocatori restano in fondo all'ordinamento invece di apparire in
cima con la media del campo.

Sotto ogni nome nell'elenco c'è **l'ultimo mazzo registrato** da quel giocatore:
la carriera copre più set, e quello che uno gioca adesso dice più di quello che
ha giocato più spesso due formati fa.

Nella scheda: tornei giocati, partite, percentuale di vittorie sulle partite,
miglior piazzamento e numero di top 8; poi la ripartizione per set e l'elenco
degli eventi con mazzo, piazzamento e record.

Nella ripartizione per set, accanto al miglior piazzamento c'è **il mazzo con cui
l'ha ottenuto** — non il più giocato di quel set, che è un'altra domanda. Dove la
lista non è mai stata risolta la casella resta vuota: non sappiamo cosa ha
giocato, e scrivere «Unknown» sarebbe fingere di saperlo.

Nell'elenco degli eventi **il piazzamento porta con sé il numero di
partecipanti**: un dodicesimo posto è una buona giornata in una sala da duecento
e una brutta in una sala da quattordici, e il numero da solo non può dire quale
delle due. Il nome del leader apre la lista che è stata registrata, la riga della
base apre l'archetipo.

Dove il giocatore ha una foto, **la miniatura in cima si apre**: a 48 pixel non
si riconosce una faccia.

### Cosa gioca, e come va

Sotto lo storico ci sono quattro riquadri che rispondono alle due domande per cui
una scheda si apre davvero.

**Cosa gioca**: gli archetipi che ha portato, con quante liste, la percentuale di
match vinti e il miglior piazzamento ottenuto con ciascuno.

**Andamento nel tempo**: mese per mese, la percentuale di match vinti, disegnata
come barre. Una carriera si legge per la forma che ha — se sta salendo, se è
calata dopo una rotazione — e dodici numeri incolonnati quella forma non la
mostrano.

**Matchup personali**: contro quali archetipi ha giocato e come è andata. Solo
da tre match in su: sotto quella soglia una percentuale è un lancio di moneta con
la virgola.

**Avversari più frequenti**: chi ha incontrato più spesso, e il bilancio con
ciascuno.

In tutti e tre gli elenchi di nomi ogni riga porta **l'immagine del leader** — o
la foto dell'avversario, dove c'è: sei righe di testo si leggono una per una, sei
leader si riconoscono in un colpo d'occhio.

Due cose sul conteggio, perché cambiano i numeri. Un match è vinto quando le
partite vinte superano le perse, non quando l'iscrizione si piazza bene: un
record è fatto di match. E le iscrizioni di chi non ha pubblicato la lista **non
contano come archetipo** — sono più numerose di qualunque mazzo vero e
comparirebbero in cima a "cosa gioca" senza dire niente — però i loro match
restano nel record e nell'andamento, perché quelle partite sono state giocate.

## Notizie

Gli articoli pubblicati dall'editore del gioco, dal più recente. Titolo,
sottotitolo e data; il titolo apre l'articolo sul sito ufficiale, in una scheda
nuova.

Qui è mirrorato **l'indice, non il testo**: quello che si legge resta la pagina
di chi l'ha scritta, che è la copia che non invecchia.

L'elenco segue la lingua scelta in alto. Non tutti gli articoli escono tradotti
nello stesso momento — un'anteprima esce prima in inglese — quindi quando nella
tua lingua non c'è ancora nulla la pagina mostra gli articoli in inglese e lo
dice.

Le notizie **non risentono dei filtri**: un articolo non appartiene a un set né
a un formato.

## Novità

Cosa è cambiato nel sito, versione per versione, dalla più recente. Ogni voce
porta il numero di versione, la data e l'elenco di cosa è stato aggiunto,
cambiato o corretto.

Quando esce una versione nuova le sue note **compaiono da sole** la prima volta
che apri il sito, una volta sola: chiuso il riquadro non torna, e da qui si
rileggono quando vuoi. Un browser che apre il sito per la prima volta non si
prende tutta la storia in faccia — parte da quello che c'è e ti mostrerà la
prossima.

Le stesse note vengono pubblicate nel canale Discord della comunità, in italiano
e in inglese, così chi segue di là le legge senza aprire il sito.

I numeri di versione seguono la convenzione consueta: il numero centrale sale
quando arriva qualcosa di nuovo, l'ultimo quando è una correzione, il primo
quando cambia il modo stesso di leggere i dati.

La versione che stai usando è scritta in fondo a ogni pagina, e cliccandola si
arriva qui: serve a sapere se quello che vedi è già l'ultimo, e a citare la
versione giusta quando segnali qualcosa.

## La lingua delle carte

Il sito segue la lingua che scegli in alto, e **le carte pure**: nome della
sottotitolatura, tratti, arene, rarità, nome del set e **anche l'immagine**, che
l'editore stampa in ogni lingua.

Alla prima visita la lingua non te la sceglie a caso: prende quella del browser
se è una di quelle in cui il gioco è pubblicato, altrimenti l'inglese. Da lì in
poi decide il pulsante in alto, e la tua scelta vince sempre su quello che dice
il browser.

Le carte esistono in inglese, italiano, francese, tedesco e spagnolo. Una carta
che l'editore non ha ancora tradotto resta in inglese **da sola**: non ti
ributta l'intera pagina in inglese, perché la ricaduta è per singola carta e per
singolo campo. Quindi può capitare una carta italiana con il sottotitolo ancora
inglese — è la verità di come sta la traduzione, non un errore.

Anche il **nome** segue la lingua, non solo il sottotitolo: l'editore traduce
entrambi, e *Overwhelming Barrage* si chiama *Sbarramento Soverchiante* in
italiano. L'unica cosa che non cambia mai è il **tipo** (Leader, Base, Unit),
che è la chiave con cui il sito cerca le carte — tradurlo vorrebbe dire non
trovarne più nessuna.

Il catalogo tradotto è anche quello che **risolve le liste registrate in
un'altra lingua**. Una lista francese arriva scritta *Luke Skywalker | Ami
Fidèle*, e sotto il nome inglese non trovava niente: finiva fra le carte
irrisolte e qualcuno doveva dirle a mano cos'era. Ora quella grafia è nel
catalogo, e la carta si aggancia da sola — e da lì in poi la lista si legge
nella lingua di chi la guarda, non in quella di chi l'ha registrata.

Con due cautele, entrambe volute. L'inglese prova per primo, quindi una lista
inglese non può essere dirottata da una traduzione. E se la stessa grafia
raggiunge due carte **diverse** la risposta è **nessuna**: un nome irrisolto si
vede nella pagina apposita e qualcuno lo sistema, un nome risolto male diventa
un dato e non se ne accorge nessuno.

Diverse vuol dire diverse davvero. Una carta ristampata in un secondo set è la
stessa carta stampata due volte, non due carte, e ora viene trattata come tale:
prima *Ouvrir le Feu* restava irrisolta perché Open Fire esiste in due set,
mentre la stessa lista scritta in inglese si risolveva senza problemi.

## La tua collezione

**Non ha una pagina sua: vive dentro il Catalogo.** È anche l'unica parte del
sito che chiede un account: senza, il Catalogo si sfoglia tutto lo stesso, ma il
conteggio delle copie lascia il posto all'invito a registrarsi.

Ogni carta porta, nella riga sotto l'immagine insieme al set e al prezzo,
**quante ne hai**. Il colore dice a
colpo d'occhio come stai: rosso se non ne hai nessuna, ambra mentre te ne
mancano, verde da tre, e pieno a quattro — il playset, l'unico numero che vuol
dire "a posto".

I colori sono quelli che il sito usa per le quantità, non quelli degli aspetti:
rosso, verde, giallo e blu qui significano Comando, Aggressività, Astuzia e
Vigilanza, e un segno di quei colori su una carta si leggerebbe come l'aspetto
invece che come "quante ne ho".

Il numero è quello **di quella versione**, non della carta intera, e somma
tutti i suoi gradi in tutte le lingue. La griglia mostra una piastrella per
versione — Standard, Prestige, Weekly Play (il promo dei tornei) — e ognuna
risponde per sé: la Standard conta normale, foil, hyperspace e hyperspace foil,
la Prestige conta normale, foil e serialized (in Secrets of Power anche le
serialized gold e rose gold dell'edizione Carbonite).

Toccando una piastrella la carta si apre **su quella versione**: dalla Prestige
si arriva alla Prestige, con la sua figura, il suo numero di collezione e i suoi
prezzi, non alla stampa normale. In cima alla pagina, sotto il nome, la striscia
**Versioni** ha un riquadro per ogni versione della carta, con lo stesso numero
della piastrella, e si passa dall'una all'altra senza tornare al catalogo.

Sotto il nome ci sono anche **la carta precedente e quella successiva del set**,
in ordine di numero di collezione, con il punto in cui sei («12 di 252»). Si
resta sulla versione che stai guardando: dalla Prestige si passa alla Prestige
successiva, saltando le carte che non ne hanno una. I gettoni vengono dopo
l'ultima carta, perché condividono i numeri con le carte vere. La stessa barra
c'è in cima a *Prezzo e stampe*, e da lì la carta nuova si apre già su quel
riquadro: un raccoglitore si segna carta dopo carta, senza risalire ogni volta
oltre l'immagine. Con una tastiera funzionano anche le frecce sinistra e destra.
Passare da una carta all'altra non riempie la cronologia: *Torna al catalogo*, e
il tasto indietro del browser, riportano al catalogo da cui eri partito, nel
punto in cui eri, non alla carta di prima.

Nel riquadro **Prezzo e stampe** c'è una riga per ogni grado della versione
scelta, ciascuna con i suoi pulsanti `−` e `+`: per segnare una Prestige foil non
serve selezionarla prima. Il numero accanto a ogni riga sono le copie **nella
lingua scelta sopra la lista**, in *Lingua delle copie*: **Non indicata**,
English, Italiano, Français, Deutsch o Español. È quella in cui `−` e `+`
contano.

Di partenza è *Non indicata*: la lingua di una copia la dici tu, il sito non la
indovina. Non dipende nemmeno dalla lingua in cui leggi il sito, perché chi usa
il sito in italiano può benissimo segnare un raccoglitore di carte inglesi. Se
la lingua delle tue copie ti interessa, sceglila una volta: il browser la
ricorda da una carta all'altra, finché non torni a *Non indicata*.

Se di quella stampa ne hai anche in un'altra lingua, o senza lingua, la riga lo
dice a parte («+2 in altre lingue»): sono righe diverse della collezione, e
passando a quella scelta compaiono col loro numero.

Sotto c'è **Le tue copie**:

- ogni versione che possiedi, con set, numero e, se l'hai indicata, la lingua
- la riga di riepilogo: quante in tutto, quante in prestito, quante disponibili
- chi ha le tue copie, da quando e fino a quando, e il pulsante per segnarle
  tornate
- **Ti hanno prestato**: le copie di qualcun altro che hai tu, con il nome di chi
  te le ha date

Si aggiunge guardando l'immagine, che è il momento in cui uno sa se ce l'ha.

### La collezione nel catalogo

Con un account, sopra le carte del catalogo c'è una barra con quattro scelte
oltre a *Tutte*:

| Scelta | Cosa mostra |
| --- | --- |
| **Le mie** | le versioni di cui hai almeno una copia |
| **Mi mancano** | quelle di cui non ne hai nessuna, oppure, scegliendo *per giocare*, quelle di cui hai meno di 3 copie |
| **Prestate** | quelle di cui qualcuno ha una tua copia in mano |
| **Ricevute** | quelle di cui tu hai una copia di qualcun altro |

Rispondono per versione, come il numero sotto ogni carta: con due Standard Foil
la carta normale è fra *Le mie*, ma la sua Prestige può essere fra *Mi mancano*.

*Mi mancano* ha due letture. **Per collezione** sono le versioni di cui non hai
nessuna copia. **Per giocare** sono le carte di cui hai meno copie di quante ne
regge un mazzo: tre, e una sola per leader e basi. Le copie si contano su tutte
le stampe e tutte le versioni della carta, perché a un mazzo non importa quale
sia, e ogni carta compare una volta sola, con sotto quante ne hai su quante
servono (*1/3*).
Si combinano con tutto il resto — set, ricerca, filtri — quindi «le carte di
Ashes of the Empire che mi mancano, solo leader» è una scelta per cosa.

Sotto le scelte c'è il riepilogo: **quante copie** hai, **quante carte
diverse** (una carta in tre versioni e due lingue conta una volta), **quanto
valgono**, quante sono in prestito, quante ne hai ricevute e quanti prestiti
sono **in ritardo**.

Il valore è la somma dei prezzi che vedi sulle carte, versione per versione,
moltiplicati per le copie: lo stesso prezzo della scheda della carta, quindi con
le stesse avvertenze sul mercato. Le copie che non hanno un prezzo **non
contano zero**: sono dette a parte, «senza prezzo», perché un totale che lascia
fuori un terzo del raccoglitore senza dirlo sembra una risposta e non lo è.

Scegliendo un'espansione dalle schede compare anche **quanta ne hai**: le carte
di quel set di cui hai almeno una copia, in qualsiasi versione e lingua, sul
totale delle carte del set, gettoni esclusi. Conta la carta e non la stampa
perché la domanda è «cosa posso mettere in un mazzo»: una hyperspace è quella
carta quanto la normale. Va letta contro l'obiettivo che hai: per un giocatore
il set è a posto molto prima del cento per cento, perché le comuni e le non
comuni che non gioca nessuno non servono.

**Segna copie** serve per riempire la collezione senza aprire le carte una per
una: si sceglie il set, si cerca, si tocca `+`. Sotto ogni carta compare **una
riga per ogni stampa di quella versione**, ciascuna col suo `−` e `+`: sotto la
Standard la normale, la foil, la hyperspace e la hyperspace foil; sotto la
Prestige la normale, la foil, la serialized e, dove esistono, le serialized gold
e rose gold. Così un raccoglitore si segna nell'ordine in cui è, carta per carta,
comprese quelle lucide. Le carte successive si caricano da sole man mano che
scendi, e aprendo una carta per controllarla si torna al catalogo nel punto in
cui eri. Le copie contano nella lingua scelta accanto al pulsante, che di
partenza è *Non indicata* come nella scheda della carta.

Mentre segni le copie, sotto l'intestazione resta **una barra fissa** con la
lingua delle copie.

**Vai a** porta direttamente a una parte della vista: i leader, le basi, le carte
di ogni aspetto (con il colore accanto), le neutre, i token, le Showcase, le
Prestige e ogni gruppo di premi. Su uno schermo largo è una colonna di fianco
alla griglia, che resta in vista mentre scorri; da telefono è una striscia sotto
l'intestazione. Le carte si caricano a pagine, quindi per arrivare alle Prestige
il catalogo carica prima quelle che mancano e poi si ferma sulla prima Prestige.

## Prestiti

Dalla carta, accanto alla versione che vuoi prestare: *Presta*. Quante copie, a
chi e, se vuoi, **entro quando** devono tornare. A chi, in due modi.

**A un iscritto**, scelto per nome da un elenco: è l'unico modo perché la carta
compaia anche a lui. La vede aprendo quella stessa carta, sotto *Ti hanno
prestato*, e nel catalogo fra le *Ricevute*.

**A qualcun altro**, scrivendo un nome: non tutti vogliono un account, e
rifiutare di registrare un prestito perché la persona non si iscrive rende
sbagliato il registro, non iscritta la persona. Quel nome serve solo a te.

Le copie prestate restano contate fra quelle che possiedi ma non fra quelle
disponibili, e non puoi cancellare una riga né scendere sotto il numero che hai
prestato: finché le carte sono in mano a qualcun altro esistono, e un registro
che dice due mentre tre sono nel raccoglitore di un altro ha smesso di essere un
registro.

**La data è facoltativa.** Un prestito senza data non è mai in ritardo; uno con
la data lo diventa **il giorno dopo**: dovuto per venerdì, è in ritardo sabato.
Il ritardo si vede in giallo sulla carta, nel pannello dei prestiti e nel
riepilogo della collezione. La data si può spostare o togliere quando vuoi.

### Il pannello dei prestiti

Scegliendo *Prestate* o *Ricevute* nel catalogo, sopra le carte compare l'elenco
dei prestiti di quel verso, quelli ancora aperti per primi. Ogni riga mostra
**l'immagine della stampa prestata** — la hyperspace se è uscita la hyperspace,
così si riconosce la copia da restituire — e dice la versione, a chi o da chi,
**da quanti giorni** e, se c'è, la data.

In cima ci sono **le persone**, ciascuna con quante copie ha ancora fuori e un
segno se ha qualcosa in ritardo. Toccandone una restano solo i prestiti con lei:
è lo storico con quella persona, quello che si vuole avere davanti prima di
darle un'altra carta. Con *Anche quelli chiusi* compaiono anche i prestiti già
tornati, con la data del rientro.

**Si può segnare tornata una parte.** Se di tre copie ne sono tornate due, *Ne
sono tornate…* chiede quante: quelle due diventano un prestito chiuso oggi, e
la terza resta fuori. Il prestito non viene corretto al ribasso, perché
scriverci «1» cancellerebbe il fatto che ne erano uscite tre.

**Solo chi ha prestato può segnare la restituzione**, perché il registro dice
dove sono le sue carte e solo lui sa che sono tornate. Chi ha ricevuto vede le
stesse righe senza pulsanti.

## Lista dei desideri

*Desiderati*, nel menu delle carte, raccoglie in un posto solo **quello che ti
manca, e nient'altro**. Le carte che hai già non compaiono: tutto viene
confrontato con la collezione ogni volta che apri la pagina, e una carta sparisce
dalla lista quando la aggiungi alla collezione, senza toccare niente. In cima c'è
quante copie ti mancano in tutto; sotto ci sono due parti, gli obiettivi e le
carte singole.

### Obiettivi

Un obiettivo è **una regola**, non un elenco di carte: «3 copie di ogni carta di
Legends of the Force». Si sceglie in tre passi.

1. **Il set**, oppure nessuno per **tutte le espansioni**. Un'espansione vuol dire
   le sue carte; le promo che ristampano una sua carta non sono carte in più. Si
   può scegliere anche una scheda di promo del catalogo, per collezionare quelle.
2. **Quante copie di ognuna**, da 1 a 3. Di leader e basi ne basta sempre una,
   anche in un obiettivo da tre: è quello che regge un mazzo.
3. **Cosa conta come copia**, che è dove giocatore e collezionista si dividono:

| Scelta | Cosa conta |
| --- | --- |
| **La carta, in qualsiasi stampa** | qualunque copia della carta: anche le promo, Store Showdown, Weekly Play e le ristampe in altri set. È quello che serve per giocare |
| **Solo le stampe del set** | solo le stampe dell'espansione: la normale, la hyperspace, le foil, la Showcase e le Prestige. Una promo della stessa carta non conta |
| **Ogni versione a sé** | la normale, la Showcase e la Prestige si contano separatamente; foil e hyperspace valgono per la normale |
| **Ogni stampa a sé** | ogni stampa conta da sola, anche foil, hyperspace e serialized: il set completo del collezionista |

I tre obiettivi più comuni sono già pronti in cima al modulo: **Una copia di ogni
carta**, **3 copie per giocare** (tre in qualsiasi stampa) e **3 copie dal set**
(tre fra le stampe dell'espansione). Sotto il pulsante il modulo rilegge
l'obiettivo come verrà salvato. Lo stesso set con lo stesso modo di contare è lo
stesso obiettivo: richiederlo cambia solo il numero di copie.

Ogni obiettivo mostra quante copie ti mancano e quanto costano, e la barra dice
**quante carte della regola hai già completato** sul totale. Per esempio «3 copie
per giocare» e «3 copie dal set» sullo stesso set possono dare numeri diversi:
una carta di cui hai due copie del set e una promo è completa per giocare, ma non
per il set. *Mostra cosa manca* apre l'elenco delle sole carte mancanti, in ordine
di numero, con quante ne hai, quante ne mancano e il prezzo di una copia; c'è una
ricerca per nome e il *CSV* esporta l'obiettivo intero, non solo la pagina.

Dal **catalogo**, sopra le carte, *Crea un obiettivo per questo set* apre la
lista dei desideri con il set della scheda già scelto.

### Carte singole

Sono le carte chieste una per una: dalla **scheda di una carta**, sotto *Le tue
copie*, o con *Aggiungi le mancanti ai desideri* sotto una lista automatica o
importata. Una carta singola è **in qualsiasi versione** oppure **una stampa
precisa**: *la Hyperspace Foil* si completa solo con quella, e le copie normali
non contano.

Il numero accanto alla carta è **quante copie cerchi ancora**, non quante ne vuoi
in tutto. Con due copie in collezione, il primo `+` vuol dire «ne cerco una
terza». *Completa a 3* (a 1 per leader e basi) chiede quelle che mancano per un
mazzo. Quando una carta singola è completa sparisce dalla lista; in fondo c'è
quante lo sono, e *Toglile dalla lista* le cancella. *Copia come testo* dà
l'elenco delle carte singole che mancano, da mandare a un negozio o da portare a
uno scambio.

### Condividere la lista

**Crea un link** la fa vedere a chi lo riceve, senza il tuo nome: gli obiettivi
e le carte singole, solo quello che ti manca. Chi la apre con un account vede
anche, accanto a ogni carta, **quante copie ne ha lui da darti**, contate come le
conta l'obiettivo e meno quelle che ha prestato. Come per le liste, il link si
ritira, e ricreato è un altro.

## Catalogo carte

Tutte le stampe, set per set, con una casella di ricerca e un pannello di
filtri. La striscia
scorre in orizzontale con le frecce e ha **una scheda per espansione**, più
poche schede per tutto il resto: le sigle sono corte per stare nella riga,
passandoci sopra compare il nome completo.

L'ordine è fisso: prima **le espansioni dalla più recente**, poi i **promo per
anno** (*P26*, *P25*), poi *CONV*, *JUDGE* e infine *OTHER*, che raccoglie quel
che resta — la gift box, le promo Gamegenic, la promo del film e le esclusive
Costco.

I set piccoli non hanno una scheda propria. I promo settimanali, i prerelease,
gli eventi e i gettoni stanno **in fondo all'espansione a cui appartengono**:
scegliendo *SOR* si vedono le carte di Spark of Rebellion e poi, di seguito, le
sue promo. Le convention di tutti gli anni stanno insieme sotto *CONV* e i judge
sotto *JUDGE*.

Dentro ogni scheda le carte non si susseguono senza stacco: **ogni gruppo ha una
sua intestazione**. L'ordine dentro una scheda è sempre lo stesso:

1. **le carte dell'espansione**, in ordine di numero di collezione, con **i
   gettoni in fondo**: portano i numeri dei primi leader — l'Armorer e un
   Mandalorian sono entrambi *ASH 1* — e lasciati in ordine di numero
   finivano in mezzo ai leader, che non è dove si cerca uno scudo;
2. **le altre vesti delle stesse carte** — *Showcase*, *Prestige*, i promo
   settimanali — un'intestazione per veste;
3. **i premi dei tornei**, che seguono **la scala dell'organizzato**, dallo
   store showdown al galactic championship.

Gli altri gruppi seguono **la prima carta stampata di ciascuno**, non l'ordine
alfabetico.

I due set di promo dell'anno — *P25* e *P26* — sono divisi **per programma e per
evento**. I programmi seguono la scala dell'organizzato: *Store Showdown*,
*Planetary Qualifier*, *Sector Qualifier*, *Regional Qualifier*, *Galactic
Championship*. Le carte che valgono di più stanno in fondo.

Ogni programma è poi diviso **per kit**, perché ogni espansione ha i suoi store
showdown, planetary, sector e regional, e ognuno distribuisce carte sue.
L'intestazione dice quale: *Sector Qualifier · Ashes of the Empire* sono le
carte date ai sector giocati durante Ashes of the Empire, e non quelle dei
sector di Secrets of Power, che hanno un'intestazione propria. I kit dello
stesso programma sono nell'ordine in cui si sono giocati gli eventi. Il galactic
championship è uno all'anno e porta l'anno (*Galactic Championship · 2026*); i
sector e i regional della *Season 0*, la prima stagione, non erano legati a
un'espansione e portano quel nome.

Dentro ogni kit c'è un **secondo livello, più piccolo**, che dice per cosa la
carta è stata data: *Prize Wall*, *Event Pack*, *VIP Promo*. I piazzamenti —
champion, finalist, i vari top, il day two, la partecipazione e il judge — stanno
insieme sotto *Placements*, in fondo al kit: tenerli separati avrebbe voluto dire
otto intestazioni da due carte l'una.

**Una carta può stare sotto due kit.** Un kit riusa spesso carte di uno
precedente: l'event pack dei sector di Ashes of the Empire contiene anche carte
già stampate per quelli di Secrets of Power, e le trovi sotto tutti e due.
L'intestazione risponde a «cosa si vinceva a quell'evento», non a «quando è stata
stampata la carta».

Il kit di un evento futuro può essere **incompleto**: mostra solo le carte che
l'editore ha già messo nel suo database, che spesso sono quelle riusate. Una
stampa nuova che non è ancora stata assegnata a un kit compare sotto il solo
nome del programma, senza espansione.

**Queste carte si vedono più volte, ed è voluto.** Un premio è una carta di
un'espansione in una veste diversa, quindi compare **in fondo all'espansione da
cui viene** — dopo le promo settimanali, con la stessa divisione per kit — e
resta anche nel set dell'anno. Sono i due modi in cui la si cerca: per stagione
di premi, o sfogliando il set a cui la carta appartiene. Vale per tutti i
programmi, non solo per i qualifier.

Sono le uniche carte che il catalogo mostra più di una volta: se sommi i
conteggi delle schede ottieni più del totale, il motivo è questo e non un
errore.

L'aggancio all'espansione è fatto **sul nome**, perché una promo porta il numero
del set promo e non quello della carta originale. Le pochissime che non trovano
riscontro restano solo nel set dell'anno.

Sotto ogni carta, oltre a set e numero, compare **il prezzo** quando è stato
importato e **la versione**, quando non è la normale (*Showcase*, *Judge
Program*, *GC Prize Wall*). È il modo per vedere quanto vale una promo di un
torneo senza uscire dal sito.

### Cercare e filtrare

**La ricerca legge tutta la carta**: nome, sottotitolo, testo, testo del leader
schierato, azione epica, tratti e keyword. In inglese e in tutte le lingue in
cui la carta è tradotta, qualunque sia la lingua in cui usi il sito: «Annientamento»
trova Vanquish anche leggendo il sito in inglese, e si possono mescolare le due
lingue. Gli accenti non servono — «unita» trova «unità» — e gli apostrofi
storti dell'editore non fanno differenza.

Le parole devono esserci **tutte**, non una qualsiasi: «sentinella schermata»
sono le carte che hanno l'una e l'altra. Scrivere di più restringe, sempre.

Scrivendo **il set e il numero** stampati nell'angolo — «SOR 10», «sor010»,
«P25 12» — si arriva dritti a quella stampa. Un codice con dei numeri dentro,
come P25, vuole lo spazio o il trattino prima del numero.

Il pannello **Filtri** restringe per:

- **tipo**, **arena**, **rarità** e **versione** (normale, Showcase, Prestige,
  Weekly Play), scegliendone anche più d'uno: due arene vogliono dire l'una o
  l'altra;
- **aspetti**: le carte che li hanno tutti; con *Esattamente questi*, quelle che
  hanno quelli e nessun altro — Vigilanza esattamente esclude le Vigilanza
  Eroismo — e *Senza aspetto* per le carte neutre;
- **tratti** e **keyword**, scritti nella tua lingua: con più di uno, le carte
  che li hanno tutti;
- **artista**;
- **solo uniche**;
- **intervalli** di costo, potenza, PF e dei valori da upgrade: un estremo solo
  vale come «almeno» o «al massimo».

Si combinano fra loro e con la ricerca, con la scheda del set e con le scelte
della collezione. Il pulsante dice quanti filtri sono attivi, e *Togli tutti i
filtri* li toglie in un colpo. **Ordine** mette le carte per nome, costo,
potenza o PF invece che nell'ordine del set; in quel caso le intestazioni
spariscono, perché non c'è più un tratto di catalogo da intestare.

**L'indirizzo è la vista.** Ricerca, filtri, scheda e scelta della collezione
finiscono nell'URL: «le Mandaloriane da 3 o meno» è un link che si può mandare
e che si apre già filtrato. *Le mie* e le altre scelte della collezione mostrano
però la collezione di chi apre il link, non quella di chi l'ha mandato.

### Una pagina per ogni tratto, keyword e artista

Ogni tratto, ogni keyword e ogni artista ha **una pagina sua**:
*/cards/traits/Mandalorian*, */cards/keywords/Sentinel*, */cards/artists/…*.
È il catalogo con quel filtro già messo e un titolo che lo dice, e si cerca e si
filtra come il resto. Ci si arriva dalla scheda di una carta: **tratti, keyword
e artista sono link**. L'indirizzo porta il nome inglese anche leggendo il sito
in italiano, mentre il titolo è nella tua lingua.

### Da dove vengono le carte

Il catalogo arriva dal **database ufficiale del gioco**, lo stesso che alimenta
la ricerca carte del sito dell'editore. Prima veniva da swu-db, che è più comodo
da leggere ma incompleto: mancavano interi premi (lo store showdown di *Twilight
of the Republic*), due set (le convention 2026 e la promo del film) e alcune
carte avevano il nome scritto male, il che impediva di trovarne il prezzo.

Il cambio porta anche due cose che prima erano ricostruite a mano: **il tipo di
ogni stampa** con le parole dell'editore (*Standard*, *Hyperspace Foil*,
*GC Prize Wall*) e **l'ordine ufficiale dei set**.

Nel database le due cose stanno separate: la **carta**, che è quella che i mazzi
usano, e le sue **stampe**, che sono le vesti in cui è uscita. È il motivo per
cui una promo non può mai essere scambiata per la carta quando si legge una
decklist.

### Una carta, tutte le sue versioni

La stessa carta esiste in più versioni, e ognuna ha un mercato suo: *Standard*,
*Standard Foil*, *Hyperspace*, *Hyperspace Foil*, *Showcase*, *Standard
Prestige*, *Foil Prestige*, *Serialized Prestige*, più le vesti dei premi
(*SS Champion*, *GC Prize Wall*, e così via). I nomi sono quelli dell'editore.
**Ogni versione ha la propria immagine e il proprio numero di collezione**, non
quelli della normale. Non sono maggiorazioni l'una dell'altra — capita che una
serialized valga cento volte la normale, e capita che una hyperspace valga meno
della normale.

Per questo **ogni versione è una voce a sé nel catalogo**, sotto la sua
intestazione: la prestige di una carta e la sua copia da campione di store
showdown sono due carte diverse da comprare, non due modi di scrivere la stessa
riga, e nascoste dietro la stampa normale non le trovava nessuno.

L'eccezione è **la stessa veste venduta in più gradi**: la foil è la stessa
figura su cartoncino lucido, la hyperspace esce dalle stesse buste, e la
serialized è la cornice prestige numerata. Quelle stanno **sulla stessa voce** —
sotto *Prestige* trovi normale, foil e serialized insieme. Aprendola compaiono
una per riga, ciascuna col proprio set, numero e prezzo; la prima è selezionata,
e toccando il nome di un'altra **cambiano figura, prezzo grande e grafico** —
l'immagine viene sostituita, non aggiunta sotto. Nel riquadro compare solo quello che esiste
davvero, quindi non tutte le carte hanno gli stessi gradi:

- le **espansioni fino a Twilight of the Republic** avevano la foil della stampa
  normale, e non avevano prestige né serialized;
- **da Jump to Lightspeed in poi** la foil della normale non viene più quotata,
  ma compaiono **prestige, prestige foil e serialized**;
- la **showcase** c'è in tutte le espansioni, ed è sempre foil — come la
  serialized, che infatti non ha una riga foil separata;
- le **promo** hanno normale e foil, e nessuna hyperspace;
- **leader e basi** spesso hanno solo la normale e la hyperspace.

Le **serialized gold e rose gold** di Secrets of Power, che escono solo nelle
buste dell'edizione Carbonite, stanno anch'esse sotto *Prestige*, una riga
ciascuna, con lo stesso numero di collezione della serialized. Si segnano nella
collezione come le altre; il negozio di norma non le quota, quindi quasi sempre
compaiono senza prezzo.

Alcune versioni compaiono **senza prezzo**. Il prezzo si aggancia carta per
carta, e per certe vesti il negozio non vende un prodotto separato: i premi
degli store showdown delle prime tre espansioni, per esempio, esistono come
stampa ma non come articolo a listino. La voce c'è lo stesso, con la sua figura
e il suo numero — che quella veste esista è già una risposta.

Il **grafico giorno per giorno** sotto il prezzo segue la stampa scelta: quanto
costava una copia in ciascuno dei giorni raccolti, con la data sotto ogni punto.
È la stessa fonte e lo stesso storico del grafico dei prezzi, quindi
valgono le stesse avvertenze — mercato americano in dollari, e lo storico parte
dal primo import. Le stampe aggiunte ora partono da oggi: il loro grafico si
riempie con i giorni che verranno.

Se una carta ha lo storico ma non un prezzo di oggi, in testa compare **l'ultima
lettura registrata**, con la sua data: i due dati si raccolgono con job diversi e
possono non coprire gli stessi set.

Tutto questo — le stampe, i prezzi, il grafico — sta **sulla pagina della
carta**, che è dove la griglia porta quando ne tocchi una, aperta sulla versione
che hai toccato. Prima si apriva un
riquadro sopra la griglia; ora si cambia pagina, e **tornando indietro la griglia
è dove l'avevi lasciata**, con le carte che avevi già scorso e nella stessa
posizione.

### La pagina di una carta

Il nome di una carta, ovunque compaia — in una lista, nelle schede di un torneo,
nel catalogo — **apre la pagina di quella carta**. Prima il catalogo sapeva
mostrare una carta e non sapeva collegarla: il riquadro che si apriva sulla
griglia non aveva un indirizzo, quindi non si poteva mandare a nessuno, non lo si
poteva linkare da una lista e non lo trovava nessun motore di ricerca.

Sulla pagina: la figura, con il retro dove c'è; **il testo della carta**, il
riquadro di quando viene schierata e l'azione epica dei leader, ognuno al suo
posto come sono stampati sulla carta; i chiarimenti ufficiali dell'editore, dove
li ha pubblicati, tenuti separati dal testo perché non sono stampati sulla carta
e chi ce l'ha in mano cerca proprio cosa è cambiato dopo; e la scheda con set,
numero, tipo, rarità, costo, potenza, punti ferita, aspetti, arene, tratti,
parole chiave, unicità e chi l'ha illustrata. Set, numero e rarità sono quelli
della versione che stai guardando: una prestige ha il suo numero di collezione,
diverso da quello della normale.

Il testo è **nella lingua in cui stai leggendo**, quando l'editore l'ha tradotta.
Un set viene tradotto qualche settimana dopo l'uscita: finché non lo è, quella
carta resta in inglese invece di restare vuota.

Sotto, affiancati, i due andamenti che si leggono insieme: **quanto costa una
copia** giorno per giorno, con le stampe da scegliere sopra, e **quanta parte del
campo la gioca**, settimana per settimana. E infine **come va nel meta**: in
quanti mazzi entra, in quali
archetipi, con quante copie, e quanto vanno meglio o peggio i mazzi che la
giocano rispetto ai mazzi dello stesso archetipo che non la giocano. È la stessa
analisi che prima stava sulla pagina *Utilizzo carta*, filtri compresi: quella
pagina non c'è più, perché rispondeva due volte alla stessa domanda.

Un **leader** non ha questa parte, e non è una mancanza: un leader non è una
carta della lista, è il mazzo, e come va lo dicono gli archetipi che guida. Al
suo posto c'è il collegamento a quelli.

## Dove si gioca

La domanda che non si poteva fare al sito: **c'è qualcosa vicino a me**.

In cima, i paesi con almeno un evento in archivio, il più attivo per primo.
Sceglierne uno cambia l'indirizzo, quindi «dove si gioca in Italia» è una pagina
che si può mandare a qualcuno.

Scelto un paese: quanti eventi ha ospitato, quante iscrizioni in tutto, quanti
luoghi diversi e quand'è stato l'ultimo. Poi due elenchi.

**In programma** sono gli eventi *annunciati* — la stessa fonte del calendario
dei prossimi weekend nella pagina *Tornei*, con lo stesso avvertimento: sono
mostrati come li pubblica chi li pubblica, e ogni riga porta al suo annuncio.

**Dove si è giocato** è ogni luogo che compare in almeno un evento in archivio,
dal più attivo, con l'organizzatore e quante iscrizioni ha mosso in tutto. Il
nome dell'organizzatore apre la sua scheda: quali eventi organizza, quanti
giocatori, da quando. I recapiti non ci sono e non compaiono a nessuno che non
abbia il permesso di vederli — stanno dietro un'altra porta, non dentro questa
pagina nascosti bene.

I luoghi passati e gli eventi annunciati **non vengono accoppiati fra loro**.
L'archivio registra il locale come lo scrive melee («Fireball Lido di Ostia,
Italy»), il calendario registra la città da sola («Roma»), e indovinare quali dei
due sono lo stesso posto sbaglierebbe abbastanza spesso da essere peggio che non
provarci. Il paese è l'unica chiave su cui i due sono d'accordo.

## Sistema

Visibile solo a chi ha i permessi.

**Livelli degli eventi.** L'ordine dei tipi di evento che usa il filtro *Livello
minimo*. Ogni riga è un livello, il più importante in alto, e i tipi nella stessa
riga valgono uguale, come Sector Qualifier e Regional Qualifier. **Si trascinano**:
un tipo lasciato su una riga prende quel livello, lasciato fra due righe ne crea
uno nuovo; da telefono si usano le frecce su ogni tipo. Accanto a ogni tipo c'è
quanti tornei ha. In fondo ci sono i tipi **senza livello**, che contano solo
quando il filtro è spento: i tipi nuovi che arrivano dagli import compaiono lì, ed
è il segnale che serve dar loro un posto. Melee scrive il tipo a parole, e niente
in «Sector Qualifier» dice che sta sopra «Planetary Qualifier»: per questo
l'ordine è scritto qui e non dedotto.

**Job.** Le esecuzioni delle importazioni, con stato, tentativo, durata ed
errore. Da qui si lancia a mano o si pianifica:

- *Import Melee* — scarica i tornei. Senza parametri prende ieri; si può dare un
  intervallo (max 120 giorni) o una lista di link melee.gg per rifare solo alcuni
  eventi. Quando un import fallisce su qualche evento, il risultato contiene già
  i link da rilanciare.

  *Giorni indietro* è la finestra che serve alle pianificazioni: 3 significa "gli
  ultimi tre giorni fino a ieri", e la finestra si sposta a ogni esecuzione,
  mentre un intervallo di date scritto in una pianificazione rifarebbe per sempre
  gli stessi giorni. Serve perché melee si riempie in ritardo — una lista
  caricata dopo, un organizzatore che carica il giorno seguente — e rifare un
  giorno non costa nulla: un torneo già presente viene aggiornato, non
  duplicato. Se si compila anche l'intervallo di date, vince l'intervallo.
- *Import catalogo carte* — riscarica il catalogo dal database ufficiale del
  gioco, **tutti i set**:
  le espansioni e anche i piccoli set promo, judge, prerelease e convention, che
  ristampano le stesse carte con illustrazioni diverse. L'elenco dei set lo
  chiede alla fonte, quindi un set nuovo entra da solo. Va rilanciato quando
  esce un set, o quando delle carte risultano senza immagine.

  **Solo le espansioni valgono per il meta.** Le carte dei set promo si vedono e
  si prezzano nel Catalogo, ma non vengono mai usate per riconoscere il mazzo di
  una lista: la stessa carta esiste in più stampe, e l'archetipo si deriva dalla
  rarità della base — lasciar vincere una ristampa promo potrebbe riscrivere
  l'archetipo di tutti i mazzi che la giocano.
- *Import prezzi carte* — aggiorna i prezzi da TCGplayer. I prezzi si muovono
  ogni giorno, quindi ha senso pianificarlo invece di lanciarlo a mano. Prende
  solo i set già presenti nel catalogo: un set nuovo va prima importato con il
  job sopra.
- *Import notizie* — scarica gli articoli dal sito ufficiale, in italiano e in
  inglese. Ha senso pianificarlo, come i prezzi. Un articolo già presente viene
  aggiornato solo se è cambiato qualcosa, quindi rilanciarlo non costa nulla. Se
  una lingua non risponde il job va avanti con le altre e scrive quale è saltata:
  la fonte è un'interfaccia pubblica ma non documentata, e una giornata senza
  notizie in italiano non vale il fallimento dell'intera importazione.
- *Storico prezzi carte* — recupera i giorni passati dall'archivio pubblico, per
  avere un grafico senza aspettare un mese di importazioni quotidiane. Si può
  dare un intervallo di date, oppure *Giorni indietro* — 10 significa "gli ultimi
  dieci giorni", e la finestra si sposta a ogni esecuzione, che è ciò che serve a
  una pianificazione. I giorni già registrati vengono saltati, quindi un
  passaggio settimanale scarica solo i buchi veri e non ricontrolla il resto.

**Pianificare.** La ricorrenza si sceglie con i pulsanti — ogni giorno, in giorni
scelti della settimana, una volta al mese, oppure a intervalli di ore — e sotto
compare la frase che descrive quando partirà. Non serve saper scrivere un'espressione
cron: quella resta visibile sotto la frase, per chi vuole controllarla, e la
scheda *Espressione* permette comunque di scriverne una a mano. Una espressione
scritta a mano non viene reinterpretata dai pulsanti.

Il **nome della pianificazione** serve quando lo stesso import ne ha più di una —
il Melee giornaliero e il recupero settimanale, i prezzi della sera e il
passaggio del mattino. Senza nome la seconda pianificazione dello stesso job
prende il posto della prima invece di affiancarla, quindi va compilato ogni volta
che ne stai creando una accanto a un'altra dello stesso tipo. Il nome compare
poi nell'elenco, di fianco a quello del job.

Il **fuso orario** è precompilato con il tuo. Lasciarlo vuoto non significa
"quello del server": la coda registra **UTC**, e d'estate in Italia sono due ore
di differenza — un orario scritto 06:00 scatterebbe alle 08:00. Le pianificazioni
già create sono elencate sotto, ognuna con la sua frase, il fuso con cui è stata
salvata e la prossima esecuzione.

I job in corso appaiono come notifiche che si aggiornano da sole.

**Gli import Melee non partono tutti insieme.** Sono gli unici che aprono un
browser vero per leggere melee.gg, e ognuno occupa circa due gigabyte: ne gira
**uno per macchina**, quindi al massimo due per volta, e gli altri restano *In
coda* finché non tocca a loro. Lanciarne tre di seguito è legittimo — partiranno
in ordine. Gli import di prezzi e catalogo non passano da lì e partono comunque,
senza aspettare uno scraping.

Se un job smette di dare notizie per un quarto d'ora viene chiuso come
**Fallito** con la ragione scritta nel dettaglio. È il caso in cui il processo è
morto — un riavvio, un esaurimento di memoria — e prima restava *In esecuzione*
per sempre, in elenco e nelle notifiche, senza che nessuno lo avesse più in
carico. Rilanciarlo è sicuro: un torneo già importato viene aggiornato, non
duplicato.

**Un import interrotto non si perde.** Ogni torneo viene salvato appena è stato
letto, non alla fine di tutto il periodo: se il job muore a metà, i tornei già
importati restano, e il risultato del job — aperto con *Vedi* — elenca comunque
quali sono e quanti erano quelli da fare. Rilanciando lo stesso periodo si
riparte dall'inizio della finestra, ma i tornei già presenti vengono aggiornati
al volo, quindi il lavoro perso è solo tempo di lettura, mai dati.

**Carte non risolte.** L'elenco dei nomi che i tornei portano e che il catalogo
non riconosce. Un nome viene agganciato alla sua carta una volta sola, quando il
torneo viene importato: se melee lo riporta scritto in un altro modo — un
sottotitolo mancante, un accento, un simbolo di set incollato nel campo — resta
una stringa e nessuno se ne accorge, perché la lista si vede lo stesso, la carta
resta solo senza figura e il mazzo senza archetipo.

L'elenco è **raggruppato per nome, non per mazzo**: una parola sbagliata è un
problema solo, per quanti mazzi la giochino, ed è la parola che va riconosciuta.
Sotto ogni nome ci sono i primi mazzi che lo portano, con giocatore e torneo, per
arrivare al caso concreto. L'etichetta accanto dice quanto costa: un *Leader* o
una *Base* non riconosciuti tolgono il mazzo dalla tabella degli archetipi, una
*Carta del mazzo* costa solo a quella carta.

I nomi scritti *Unknown* non compaiono: è quello che l'importazione scrive quando
la classifica non dava nessun mazzo, quindi non è un nome sbagliato ma un nome
che non c'era.

Quando l'anomalia è nel catalogo — un set non ancora importato — basta rilanciare
*Import catalogo carte*: alla fine riaggancia da solo tutti i nomi rimasti
scoperti, senza reimportare i tornei.

Quando invece il nome non arriverà mai da solo alla sua carta — è scritto in un
modo che il catalogo non usa — si risponde a mano: **Associa una carta** apre la
ricerca del catalogo, limitata al tipo giusto (un leader per un leader, una base
per una base), e la scelta viene registrata come risposta a *quel nome*.

Due cose che questa scelta fa, e che vale la pena sapere:

- vale **per tutti i mazzi** che portano quel nome, non solo per quello che ti ha
  fatto notare il problema, comprese le grafie che differiscono solo per
  maiuscole o spazi;
- **sopravvive ai reimport**. Correggere il singolo mazzo non basterebbe:
  reimportare un torneo ne cancella le iscrizioni e le ricostruisce dalla
  scansione, quindi una correzione fatta sulla riga durerebbe fino al primo
  import che ripassa su quel giorno. La risposta è registrata dove i nomi
  vengono riconosciuti, quindi la ritrova anche l'import successivo.

Il messaggio di conferma dice quante righe sono state corrette subito: sono le
iscrizioni e le carte già in archivio che portavano quel nome.

C'è però un caso in cui una risposta valida ovunque sarebbe una bugia: il nome
non è scritto male, **non è proprio una carta**. Un sideboard francese che
contiene *Coupe*, un *lando caltissian / Les Yes Ouverts* battuto a memoria.
Quelle parole non vogliono dire la stessa cosa nella prossima lista che le
scrive, perché nella prossima lista quasi certamente non le scrive nessuno.

Per questi c'è **Solo per questa lista**, il pulsante accanto a ciascun mazzo
dell'elenco: assegna la carta a quella riga di quel mazzo e a nient'altro. Le
riletture successive la rispettano — è marcata come messa a mano, e la rilettura
riscrive tutto il resto ma non tocca quella.

La regola per scegliere fra i due: se la stessa parola, riscritta domani da un
altro giocatore, vorrebbe dire la stessa carta, è un alias. Se la risposta
dipende da quale lista la sta scrivendo, è una risposta valida solo lì.

**Accessi.** Quante persone entrano ogni giorno e da quale porta: con la
password, come ospite, o aprendo il link di conferma. Serve a una domanda sola —
la porta degli ospiti la usa qualcuno? — e per rispondere non serve sapere chi.

Di ogni accesso è registrato **solo quando è avvenuto e da quale porta**. Nessun
indirizzo IP, nessun browser. Un elenco di indirizzi risponderebbe a "chi", che
è un'altra domanda, e che comporta un dovere di custodia che un contatore non ha
motivo di prendersi.

Il conteggio degli account distinti esclude gli ospiti: condividono un account
solo, quindi contarli direbbe soltanto che quell'account è uno.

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

## Nomi risolti a mano

Ogni tanto una decklist scrive un nome che il catalogo non conosce — una
traduzione, un refuso, una citazione col numero di collezione davanti. Chi
amministra il sito può collegarlo alla carta giusta dalla pagina delle **carte
non risolte**, e da quel momento ogni lista che scrive quel nome trova la carta.

C'è una pagina che li elenca tutti, con accanto **cosa stanno ancora reggendo**:

| | |
|---|---|
| **Necessari** | nient'altro raggiunge quella carta |
| **Ridondanti** | le regole automatiche ci arrivano già da sole |
| **Scommesse** | il nome è di più carte e il collegamento non dice quale |

L'ultima categoria è il motivo per cui la pagina esiste. «Millennium Falcon» è
il nome di cinque carte diverse, tutte giocabili insieme: un collegamento che
dica solo quel nome risponde sempre la stessa, e sbaglia ogni volta che la lista
intendeva un'altra. Collegamenti così **non si possono più creare** — l'app li
rifiuta spiegando perché — e la risposta giusta la dà la lista stessa, dove
melee ha già scelto quale carta è.

Togliere un collegamento non perde niente: quel nome torna fra le carte non
risolte, e la scelta torna a passare da una persona.

## Se qualcosa sembra sbagliato

**Un mazzo compare due volte con basi diverse.** Non è un doppione: leader + base
sono l'archetipo, e lo stesso leader su due basi è due mazzi.

**Un mazzo senza leader né base, in un torneo a cui qualcuno ha partecipato.**
Non è un errore di lettura: quella persona si è iscritta senza registrare una
lista, oppure la lista che ha registrato è rotta all'origine e melee stessa la
dà per non valida. Il risultato del torneo resta, il mazzo no — ed è contato
fra i *Mazzi mancanti*.

**Un leader o una carta senza immagine.** Il nome non ha trovato riscontro nel
catalogo — di solito perché la fonte lo scrive diversamente. Rilanciare *Import
catalogo carte* risolve i casi noti; se resta, va segnalato.

**Un archetipo che non conosci in fondo alla classifica.** Con una sola iscrizione
un mazzo entra comunque nella tabella. I numeri smussati e il grigio servono
proprio a impedirgli di sembrare più di quello che è.

**Le percentuali non tornano con quelle di un altro sito.** Controlla tre cose,
nell'ordine: il set, il formato, e se stai leggendo match o partite.

**Il prezzo di una carta non è quello che paghi tu.** È il mercato americano in
dollari, e la data accanto dice quando è stato letto. Serve a confrontare due
liste fra loro, non a preventivare un acquisto.

**La mail di conferma non arriva.** Guarda nella posta indesiderata, poi
riprova ad accedere: se la password è giusta la pagina offre di rimandare il
link. Il tasto risponde allo stesso modo qualunque indirizzo tu abbia scritto —
non è un modo per scoprire chi ha un account qui — quindi se dopo il secondo
tentativo non arriva nulla, controlla di aver scritto bene l'indirizzo
registrandoti di nuovo.

**Il link dell'invito non funziona più.** Vale tre giorni e si consuma al primo
uso; se ne è stato mandato un altro nel frattempo, il primo è già stato
annullato. Se ne chiede uno nuovo, non si recupera il vecchio.
