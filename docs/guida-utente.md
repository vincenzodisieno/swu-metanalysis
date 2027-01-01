# Guida a Starflash

Come si legge ogni pagina e cosa significano i numeri.

> **Questo file va tenuto aggiornato.** È la fonte della guida che viene
> distribuita a chi usa il software. Ogni modifica che cambia una pagina — una
> colonna nuova, una soglia diversa, un filtro tolto, una formula rivista — si
> chiude solo quando la sezione corrispondente qui sotto dice ancora il vero.
> La regola è scritta anche in `CLAUDE.md`.

Questa guida dice **cosa** c'è in ogni pagina. Chi vuole sapere **da dove esce**
un numero trova tutto in [`guida-calcoli.md`](guida-calcoli.md) e, sul sito, nella
pagina *Metodo*.

---

## Cos'è

Starflash raccoglie i risultati dei tornei di Star Wars: Unlimited da
swu-competitivehub e melee.gg, li incrocia con il catalogo ufficiale delle carte e
risponde a tre domande: **cosa si gioca**, **cosa vince** e **se il tuo mazzo va
bene per il torneo a cui stai per iscriverti**.

I dati arrivano da soli: ogni giorno il sito scarica i tornei del giorno prima.
Non c'è niente da inserire a mano.

**Se hai due minuti**, apri *Panoramica*: dice in sei frasi com'è il formato
adesso. **Se hai un torneo**, apri *Prepara un torneo*. **Se hai una lista in
mano**, apri *Controlla una lista*.

## Non serve entrare

Il sito **si legge senza account**: tutte le pagine del meta, i tornei, le liste, i
giocatori, le carte e anche il controllo della tua lista. Il link che ti manda un
amico si apre e basta.

L'account serve per quello che il sito deve ricordare di te: i mazzi e i giocatori che
segui, le liste salvate, le copie che possiedi, i prestiti, i desideri e i filtri da una
visita all'altra. Le pagine di amministrazione restano dietro l'accesso e non compaiono nel menu di chi
non può usarle.

**Un link condiviso mostra un'anteprima.** Incollando su Discord o in una chat
l'indirizzo di un mazzo, di un torneo, di una lista o di un giocatore compare un
riquadro con il nome, la data e i numeri principali. Vale anche per la lista che hai
appena controllato e per la classifica di un organizzatore.

### La lingua è nell'indirizzo

`/meta` è la pagina in inglese, `/it/meta` la stessa in italiano. Il pulsante della
lingua cambia pagina restando dove sei, e un link arriva a chi lo riceve nella
lingua in cui l'hai copiato. Anche i numeri seguono la lingua: in italiano la
virgola separa i decimali e il punto le migliaia, in inglese il contrario.

## Come si entra

L'account **te lo fai da solo**: nella pagina di accesso, sotto il modulo, c'è
*Registrati*. Servono un nome, un indirizzo email e una password.

Subito dopo arriva una mail con un link, e finché non lo apri l'account esiste ma
non entra: il link verifica che l'indirizzo sia davvero tuo. Aperto il link sei
dentro, senza passare di nuovo dall'accesso.

**Se un account ce l'avevi già**, la pagina risponde allo stesso modo, perché altrimenti
chiunque potrebbe provare un indirizzo per sapere se è iscritto. Te lo dice la mail: il
vecchio account è rimasto com'era, e un pulsante fa scegliere una password nuova se non
ricordi la tua.

Se la mail non si vede, prova la posta indesiderata. Se non c'è nemmeno lì, riprova
ad accedere: quando la password è giusta ma l'indirizzo non è ancora confermato la
pagina lo dice e offre *Mandamelo di nuovo*. Il link vale un giorno; scaduto, se ne
chiede un altro dallo stesso punto.

Chi è stato **invitato** da un amministratore non passa da qui: il link dell'invito
serve a scegliere la password ed è già la prova dell'indirizzo.

### Provare senza registrarsi

Aprendo una carta, il conteggio delle copie non c'è finché non hai un account: al
suo posto trovi *Registrati* e *Prova come ospite*.

L'ospite entra subito, senza email e senza password, e resta sulla carta che stava
guardando. L'account dell'ospite è però **uno solo condiviso da tutti**, quindi non
salva niente: provando a cambiare qualcosa compare un invito a registrarsi, e una
striscia in cima a ogni pagina lo ricorda.

---

# Le basi

## Le parole che tornano ovunque

**Iscrizione** (o semplicemente *mazzo*, dove si contano). Un giocatore, un mazzo,
un torneo. È l'unità con cui si conta la presenza nel meta: un mazzo portato da
quattrocento persone ha quattrocento iscrizioni.

**Archetipo.** Un mazzo è identificato da **leader + base**, niente altro. Se la
base è comune, cioè una base generica di aspetto, l'archetipo prende il nome
dell'aspetto: `Capital City` diventa `Vigilance`. Se è più rara, dà lei il nome:
`Security Complex`. Le comuni di Legends of the Force e di A Lawless Time aggiungono
`Force` o `Splash`. Nel sito un archetipo è scritto con il volto del leader, il suo
nome e, sotto, la base. I colori sono due: la **riga sotto il volto** è quella del
**leader** (metà e metà per i pochi leader che ne hanno due), il **pallino** è quello
della **base**. Dove il nome della base non ci sta, come nella mappa del meta o nel
tabellone di un torneo, il pallino è nell'angolo del volto. Le barre della
rilevanza nella Panoramica e nella vista a barre della classifica, e le linee nel tempo,
hanno il colore del leader.

**Match e game.** Un *match* è lo scontro intero fra due giocatori, di solito al meglio
dei tre. Un *game* è una singola partita dentro quel match: un 2-1 sono tre game. Sono le
parole di melee; il regolamento ufficiale in italiano li chiama *incontro* e *partita*. Il
sito usa i due conti per due cose diverse:

- le **percentuali** sono **sui game**, che dicono di più: un 2-0 e un 2-1 sono lo
  stesso match vinto, ma non lo stesso scontro;
- i **risultati** sono **in match**, scritti vittorie-sconfitte-pareggi, perché al torneo
  sono i match a dare i punti: tre per una vittoria, uno per un pareggio.

La percentuale sui match c'è lo stesso, dove serve: è una colonna in più nella classifica e
fra i giocatori, e un numero da scegliere negli *Scontri* e in *Esplora i dati*.

**Il pareggio** non alza e non abbassa nessuna percentuale, in tutto il sito. Un match
finito 1-1 conta per quello che è successo, un game vinto e uno perso.

Il **pareggio intenzionale**, quello che due giocatori decidono prima di cominciare, non
conta niente: melee lo scrive come tre game pareggiati, ma nessuno si è seduto a giocare.
Resta fuori dalle percentuali e anche dal **numero di match** scritto accanto, da cui
dipende quanto fidarsi: se due mazzi sono stati abbinati otto volte e due volte i giocatori
si sono accordati, leggi sei match. Resta invece nel risultato di un giocatore a un torneo,
dove dà il suo punto. I **bye** seguono la stessa regola: contano nel risultato, non nelle
statistiche.

**Il campo.** Tutti i mazzi che potresti incontrare, ognuno con il suo peso. *Contro
il campo* vuol dire contro quell'insieme, non contro un avversario preciso.

**Ambito.** Le scelte nella barra dei filtri. Cambiare set o formato non filtra una
lista già calcolata: ricalcola tutto da capo.

## Come leggere i numeri

Sei misure compaiono in quasi tutte le pagine, sempre con lo stesso nome e lo stesso
significato. La colonna che conta è l'ultima: **contro cosa si legge**.

| Misura | Cosa dice | Contro cosa si legge |
|---|---|---|
| **Rilevanza %** | Quali mazzi incontrerai adesso: la quota con più peso alle ultime settimane, moltiplicata per le vittorie | Le rilevanze degli altri mazzi, che sommano a cento. In un formato vario pochi punti sono già tanto |
| **Vittorie %** | I game vinti contro gli avversari incontrati | Il 50%, che è la media del campo per costruzione. Quasi tutti i mazzi stanno in pochi punti intorno al 50%, quindi due o tre punti sopra sono un buon mazzo, non rumore |
| **Vittorie sul meta %** (o *Contro il campo*) | Quanto vincerebbe contro tutto il campo, dando a ogni avversario il suo peso | La *Vittorie %* dello stesso mazzo: più alta vuol dire che batte proprio i mazzi che contano |
| **Meta %** (o *Quota*) | La fetta di iscrizioni portata da quel mazzo in tutto il periodo scelto | La *Rilevanza %* dello stesso mazzo: se è più bassa, il mazzo sta crescendo o vince più della media |
| **Taglio** | Quante volte l'atteso il mazzo passa il primo taglio del torneo | 1×, cioè un mazzo qualsiasi negli stessi tornei. 2× è il doppio |
| **Scarto** | Una differenza fra due letture, in punti e con il segno | Lo zero. Per le carte, gli scarti delle altre carte dello stesso mazzo |

Accanto a molti titoli c'è un **punto interrogativo**: apre la spiegazione dei
numeri di quella pagina senza farti uscire.

### Le percentuali su pochi dati sono prudenti

Un mazzo giocato una volta e vinto una volta non è un mazzo al 100%. Le percentuali
su pochi dati vengono **avvicinate alla media del campo**, tanto più quanto meno
dati ci sono: con pochi match restano vicine al 50%, con centinaia sono quasi quelle
grezze. Passando sopra al numero si legge la percentuale grezza e su quanti match si
regge.

### I colori

| Colore | Significa |
|---|---|
| **Verde** | Sopra il 50% anche nell'ipotesi peggiore |
| **Rosso** | Sotto il 50% anche nell'ipotesi migliore |
| **Bianco o nero** | Il 50% è ancora possibile: non si può dire né sopra né sotto |
| **Grigio** | Troppi pochi dati per leggerlo |

Accanto alle *Vittorie sul meta* una **lineetta** disegna l'intervallo in cui il
valore vero cade con il 95% di probabilità: più è corta, più il numero è solido. Con
i campioni dei tornei molti mazzi restano senza colore, soprattutto in un set appena
uscito, e non è un difetto: un 53% su poche decine di match è davvero compatibile con
un mazzo da 50%.

La soglia del grigio **non è un numero fisso**: si ricava dai dati a schermo, quindi è
bassa in un set appena uscito e si alza da sola dopo qualche mese di tornei.

I colori degli aspetti (blu, verde, rosso, giallo) dicono solo di che colore è una carta:
sui mazzi la riga sotto il volto è il leader e il pallino è la base. Non significano mai
"bene" o "male".

### Come leggere il Taglio

È la misura che si legge peggio, quindi merita un esempio.

Delle iscrizioni di un mazzo, il Taglio conta quante hanno **passato il primo taglio
del loro torneo**: la top cut nei tornei di un giorno, che sia una top 4, 8 o 16, e il
**day 2** in quelli di due giorni. Arrivare fra i primi otto riesce a metà della sala
in un torneo da 16 persone e a uno su cento in uno da 800, quindi la percentuale da
sola non dice niente.

Il metro è **l'atteso**: per ogni iscrizione, i posti nel taglio divisi per gli
iscritti. Otto posti su sessanta fanno il 13%. Un mazzo che passa il taglio nel 20%
dei casi con un atteso del 13% vale **1,5×** ed è ottimo; lo stesso 20% con un atteso
del 30% vale **0,7×**, perché è stato portato soprattutto in tornei piccoli e lì ha
fatto meno di chiunque altro.

Non contano i tornei giocati solo a turni svizzeri, quelli in corso e quelli in cui il
taglio prende più di metà della sala. Con *Su quali mazzi* diverso da *Tutti* la
colonna perde senso, perché restano solo i mazzi che il taglio l'hanno passato.

### Rilevanza e vittorie sul meta

La classifica è ordinata per **Rilevanza %**: la quota del mazzo, con più peso alle
ultime settimane, moltiplicata per le vittorie e riportata a cento. **Dice cosa
incontrerai, non cosa vince**: un mazzo fortissimo che quasi nessuno gioca sta sotto uno
buono che gioca mezza sala.

**Le settimane non contano tutte uguale.** Una lista dell'ultima settimana conta per
intero, una della settimana prima la metà, una di due settimane prima un quarto. Serve
perché i mazzi cambiano in fretta: uno portato da tutti all'uscita del set e poi
abbandonato avrebbe ancora una *Meta %* alta, e ci si preparerebbe contro un avversario
che non c'è più. La *Meta %* resta quella di tutto il periodo: in classifica è spenta
all'inizio e si accende da *Colonne*, per chi vuole vedere le due una accanto all'altra.

**La rilevanza è il numero che il sito usa ovunque** per dire quanto conta un mazzo: l'ordine
degli elenchi, il peso degli avversari, la mappa, i confronti. La quota semplice resta solo
dove la domanda è quanti l'hanno portato: una singola settimana, l'andamento nel tempo, la
sala di un torneo.

**La freccia** accanto alla rilevanza dice se il mazzo sta **crescendo** o **calando**:
passandoci sopra si leggono le due quote. Compare solo quando la differenza è troppo
grande per essere un caso, quindi nella prima settimana di un set, o con pochi tornei nei
filtri, non ce ne sono quasi.

Per sapere **cosa vince** si ordina per **Vittorie sul meta %**. È la media dei matchup
del mazzo, ognuno con il peso dell'avversario nel campo. Si legge contro la *Vittorie %*
dello stesso mazzo:

- più alta: il mazzo batte proprio i mazzi più giocati;
- più bassa: il suo record è fatto contro avversari poco giocati o deboli;
- uguale: non c'è prova che vada meglio o peggio contro qualcuno in particolare.

Un matchup con pochi match conta poco, e un avversario mai incontrato conta come il
rendimento solito del mazzo.

## La barra dei filtri

Sta in cima a ogni pagina di dati e **resta visibile mentre scorri**: sai sempre di
quali tornei stai leggendo i numeri. A destra c'è scritto **quanti mazzi e quanti
tornei** ci sono dentro, che è la prima cosa da guardare: poche decine di mazzi sono un
indizio, qualche migliaio è una risposta.

| Filtro | Cosa fa |
|---|---|
| **Formato** | Premier, Limited o Eternal |
| **Set** | Un'espansione alla volta; di partenza la più recente |
| **Periodo** | *Ultimi 7 giorni*, *ultimi 30*, tutto il periodo, un tratto fra un cambiamento del formato e l'altro, oppure date precise. Accanto alle prime scelte c'è quanti mazzi contengono |
| **Altri filtri** | **Paese**, **tipo** di evento, **livello minimo** (*Planetary Qualifier e superiori* toglie Store Showdown e tornei minori) e, dove le righe sono mazzi, **piazzamento** |

I filtri scelti in *Altri filtri* compaiono nella barra e si tolgono con un tocco.
Set e formato si scelgono **uno alla volta**, di proposito: due set mescolati
descrivono un meta che nessuno ha giocato. Per guardarne più d'uno insieme ci sono
*Confronta periodi* ed *Esplora i dati*.

**L'ambito ti segue** da una pagina all'altra, così i numeri non cambiano significato
quando ti sposti. Fa eccezione *Giocatori*, dove la carriera è la carriera intera.

**L'indirizzo della pagina contiene i filtri.** Copiarlo e mandarlo a qualcuno gli fa
vedere la stessa identica vista, senza cambiare i filtri che lui aveva scelto.

### I periodi del formato

I periodi li tagliano i ban, le sospensioni, le rotazioni e le uscite che entrano nel
pool a metà di un set. L'ultimo è **ancora aperto**: *dal 10/11 a oggi* vuol dire
proprio a oggi, e la settimana prossima comprenderà anche i tornei della settimana
prossima.

Quando un set è stato tagliato più volte ci sono anche le voci *e tutto quello che è
venuto dopo*, che partono da un cambiamento e arrivano alla fine del set. Si leggono
così tre cose diverse: il set intero, tutto quello che è successo da un cambiamento in
poi, oppure solo l'ultimo tratto.

### Quando ci sono pochi dati

**Un periodo vuoto non svuota la pagina.** Nei primi giorni dopo un ban la classifica
mostra il **periodo precedente**, con un avviso che dice quale stai guardando e un
pulsante per farne la tua scelta. Un solo passo indietro: due sarebbero un altro
formato.

Con pochi mazzi nell'ambito, *Panoramica* lo dice sotto la barra e tiene i numeri
prudenti; le frasi che richiederebbero più dati non compaiono invece di dire una cosa
non provata.

### Quanto è completo quello che leggi

Toccando il numero di mazzi e tornei nella barra si apre la **copertura dei dati**:
quanti eventi hanno pubblicato la classifica, quante liste sono state registrate, la
data dell'ultimo torneo e, uno per uno, gli eventi senza classifica, che **non entrano
in nessun numero**.

Le liste che mancano possono mancare per tre motivi diversi:

| Cosa dice | Vuol dire |
|---|---|
| **mai pubblicate** | il giocatore non ha registrato nessuna lista |
| **rifiutate da melee** | la lista c'è, ma melee la segna come non valida |
| **lette parziali** | ne abbiamo lette meno carte di quante melee dichiara |

In tutti e tre i casi il mazzo resta nella quota e negli scontri, perché al tavolo
c'era; le sue carte invece restano fuori dalle percentuali delle carte, che altrimenti
verrebbero più basse del vero.

## Muoversi nel sito

Su uno schermo largo il menu è una **colonna a sinistra**, divisa per quello che si
viene a fare:

| Gruppo | Pagine |
|---|---|
| **Il meta** | Panoramica, Classifica, Scontri, Andamento, Settimana, Esplora i dati |
| **Preparati** | Prepara un torneo, Controlla una lista, Confronta periodi, Dove si gioca e, con un account, Le mie liste e Quello che segui |
| **Archivio** | Tornei, Decklist, Giocatori, Carte e, con un account, Desiderati |
| **Formato e sito** | Ban e rotazioni, Metodo, Missioni, Notizie, Novità, Segnalazioni e idee |

Il pulsante in cima alla colonna la riduce a sole icone, e la scelta resta. In fondo ci
sono l'accesso, la lingua, i [prezzi](#il-prezzo) e il tema chiaro o scuro. Da telefono in
basso c'è una **barra con cinque voci** — Panoramica, Classifica, Scontri, Preparati e
Menu — e *Menu* apre tutte le altre pagine.

**Cerca** trova mazzi, carte, giocatori, tornei e pagine scrivendo qualche lettera. Si
apre anche con `Ctrl K` (`Cmd K` su Mac), e con le frecce e Invio si arriva dove serve
senza toccare il mouse.

Da telefono le tabelle mostrano le colonne che contano, a grandezza leggibile, invece
di rimpicciolire tutto. Gli elenchi lunghi si aprono sulle prime righe con *Mostra
tutti* in fondo, e spesso con una casella per cercarci dentro.

**Tutto quello che ha un nome si apre.** Un mazzo porta alla sua scheda, un giocatore
alla sua carriera, un torneo all'evento, una carta alla sua pagina. Col mouse sopra a
una carta se ne vede l'immagine; su telefono si tocca la miniatura.

**Tornare indietro ti riporta dov'eri**, nello stesso punto della lista. Cambiare un
filtro invece riparte dall'inizio, perché è un'altra lista.

**CSV.** Classifica, scontri, carte di un mazzo, classifica di un torneo ed *Esplora i
dati* si scaricano in un file che si apre con qualsiasi foglio di calcolo: la stessa
popolazione e lo stesso ordine che vedi, con tutte le colonne, anche quelle nascoste.
Nel file i decimali hanno il punto.

## Quello che segui

Con un account si seguono **fino a trenta mazzi e trenta giocatori**: il pulsante *Segui*
è in cima alla loro pagina. Nella pagina di un giocatore c'è anche *Sono io*, che dice al
sito quale nome usi su melee.gg. Lo vedi solo tu: nella pagina pubblica di quel giocatore
non cambia niente, e nessuno sa chi lo segue.

Da quel momento la Panoramica si apre con **Per te**: i tuoi ultimi risultati, i mazzi che
segui con la quota e le vittorie, e l'ultimo torneo di ogni giocatore. I numeri sono quelli
del periodo scelto nei filtri, gli stessi della Classifica: un mazzo *non giocato* è un
mazzo che in quel periodo non ha portato nessuno.

La pagina *Quello che segui* raccoglie tutto, e da lì si aggiunge o si toglie senza passare
dalle singole pagine.

**Il riassunto del lunedì** è una mail a settimana, e parte solo se la chiedi da quella
pagina. Dice come sei andato tu, come sono andati i giocatori e i mazzi che segui, quali
sono stati i mazzi più giocati e chi ha vinto i tornei più grandi. Conta **solo i tornei di
quella settimana**, quindi le percentuali sono più ballerine di quelle del sito, e la
variazione della quota è in punti rispetto alla settimana prima. Se non si è giocato non
arriva niente. Si spegne dalla stessa pagina o con il link in fondo a ogni mail, senza
bisogno di accedere.

---

# Il meta

## Panoramica

È la home. Risponde a «com'è il formato adesso» senza chiederti di saper leggere una
tabella.

**Le frasi in alto** sono sei, e ognuna compare solo quando i dati bastano per dirla:

| Frase | Cosa dice |
|---|---|
| **Il più giocato** | Ogni quanti match lo incontri, e quanto vince contro il campo |
| **Il più forte contro il campo** | Scelto sul caso peggiore del suo margine d'errore, non sulla percentuale più alta, che di solito è di chi ha giocato poco |
| **Chi batte…** | L'avversario con la probabilità più alta contro il mazzo più giocato |
| **Poco giocato, vince** | Un mazzo che portano in pochi e che è sopra il campo senza dubbio |
| **Molto giocato, vince poco** | Un mazzo comune che contro il campo perde più di quanto vince |
| **In crescita** | Chi ha guadagnato più presenza nelle ultime due settimane rispetto alle due prima |

**La mappa del meta** mette ogni mazzo su due assi: **in alto i più giocati adesso, a
destra quelli che vincono contro il campo**. In alto a destra ci sono i mazzi da battere, in
basso a destra le scoperte, in alto a sinistra le abitudini che non rendono. Toccando un
volto si apre il mazzo; *Ingrandisci* la apre a pagina intera.

**Cosa affronterai** sono i primi mazzi per rilevanza, con la freccia di chi cresce o cala
e le vittorie contro il campo. **Chi si muove** confronta la media delle ultime due settimane concluse con le
due precedenti, così un movimento deve reggere due fine settimana per comparire. **Chi
ha vinto nel weekend** elenca i vincitori degli eventi più grandi dell'ultimo fine
settimana di tornei.

Sotto ci sono le **carte del momento** (le più giocate e quelle che rendono di più a chi
le gioca), i **prezzi in movimento** (solo carte che qualcuno gioca davvero, sul mercato che
hai scelto) e le ultime **notizie**.

## Classifica

Una riga per mazzo, in ordine di rilevanza. Sopra la tabella ci sono i comandi:

- **Raggruppa per** conta gli stessi match in un altro modo: per *leader e base*, che è
  l'archetipo, per *leader*, per *base*, per *aspetto*, per *aspetti del leader* o per
  *set del leader*. Le quote sommano sempre a cento.
- **Su quali mazzi**: tutti, solo chi ha chiuso in *Top 8*, solo i *vincitori*. Quando
  non è *Tutti* compare un avviso, perché lì le vittorie sono alte per costruzione: sono
  mazzi che hanno vinto abbastanza da entrarci.
- **Cerca un mazzo** mostra solo i mazzi che corrispondono, e ognuno **tiene la sua
  posizione** in classifica.
- **Colonne** sceglie cosa vedere: ci sono anche la *Meta %*, il *Record* in match e le
  *Match %*, cioè le vittorie contate a match interi. La scelta resta per le visite
  successive.
- **Vista**: tabella, grafico a barre o la mappa, qui a pagina intera.

Cliccando un'intestazione si ordina per quella colonna; da telefono c'è *Ordina per*, e
la colonna scelta è quella che si vede.

**Com'è fatto il campo**, sotto, raggruppa tutti i mazzi per **tipo di base** o per
**leader con o senza Force** e mostra per ogni gruppo rilevanza, vittorie e taglio. Serve a
vedere le abitudini che nessuna riga della classifica può mostrare, perché ogni
archetipo da solo è pochi punti del campo.

| Tipo di base | Cos'è |
|---|---|
| **Semplice** | Solo punti ferita, nessun testo |
| **Force** e **splash** | Generiche come le semplici, ma con un'azione epica e meno punti ferita |
| **Con abilità** | Le rare con un testo proprio, che danno il nome all'archetipo |

## Scontri

Chi batte chi. **Matrice** è la tabella completa: il mazzo in **riga** contro quello in
**colonna**, con il record sotto e il rendimento complessivo nella colonna *Totale*. Si
apre su tutti i mazzi che la tabella regge, dai più giocati, e *Mazzi* la restringe;
*Scegli i mazzi* tiene in riga solo quelli che ti interessano.

**Un mazzo** mostra invece tutti gli avversari di uno solo, dai più giocati, dai
migliori o dai peggiori. Da telefono la pagina si apre così, perché una matrice intera su
uno schermo stretto fa perdere l'intestazione.

**Numero** sceglie cosa c'è scritto nella casella:

- **Game vinti**, quella di partenza, e **Match vinti**: le percentuali così come sono
  registrate. Servono a capire contro chi perdi davvero, quindi cosa allenare.
- **Attesa**: quanti game ci si può aspettare di vincere. Parte dal rendimento generale
  del mazzo e si sposta verso lo scontro diretto quanto i game giocati lo giustificano. Serve
  a stimare un torneo intero, ma addolcisce gli scontri poco giocati: uno perso spesso
  in pochi match può sembrare quasi pari.

Il **colore segue il numero che stai leggendo**: verde favorito, rosso sfavorito, e più è
forte più lo scontro è netto. Con pochi match resta pallido, perché un 0-1 non dice ancora
niente: il record sotto, in match, dice su quanto si regge la percentuale. Per questo le due
possono non andare d'accordo: chi vince 2-1 e perde 0-2 ha un match per parte, ma due game
su cinque. Il mirror è al 50%
per costruzione, quindi non viene mostrato.

Negli elenchi, dove c'è posto, la percentuale registrata è quella grande e l'attesa le sta
accanto. *Dai migliori* e *dai peggiori* mettono in testa gli scontri giocati abbastanza da
contare, e in coda gli altri.

## Andamento

Chi sale e chi scende, settimana per settimana. Il grafico in alto disegna **fino a otto
mazzi**: si parte dai primi della classifica, si aggiungono scrivendone il nome o con la
casella accanto a ogni riga dell'elenco. Quattro misure: quota, vittorie, taglio e numero
di mazzi.

Sotto c'è **l'elenco di tutti i mazzi**, ognuno con la sua linea in piccolo. Ogni linea
piccola ha una scala sua: dice la forma, non quanto è grande il mazzo.

- **Adesso** è la media delle ultime due settimane;
- **Scarto** è la distanza dalle due precedenti, in punti.

Ordinando per *Crescita* si vede cosa si sta muovendo, anche lontano dai primi posti.

Un punto è **una settimana intera**, dal lunedì alla domenica. La settimana in corso
compare quando è finita: prima conterrebbe pochi tornei e farebbe cadere tutte le linee
insieme. **Un buco nella linea è un'assenza, non uno zero**: quella settimana il mazzo
non l'ha portato nessuno.

## Settimana

«Cosa è cambiato da quando ho guardato l'ultima volta». Una pagina per ogni fine
settimana di tornei, con un indirizzo suo che resta valido per sempre; in fondo c'è
l'elenco di tutte.

| Riquadro | Cosa dice |
|---|---|
| **In cima** | Tornei, iscrizioni, match e archetipi, con il confronto sulla settimana prima |
| **Chi ha vinto** | I vincitori degli eventi più grandi, con il mazzo |
| **Chi si è mosso** | Chi è salito, chi è sceso e chi è comparso, in punti di quota |
| **Quota di ogni mazzo** | Tutti i mazzi della settimana, con la distanza da dov'erano prima |
| **Scontri che si sono mossi** | I matchup diversi da tutto quello giocato **prima**, non dal 50%. Con pochi match è un indizio, non una sentenza |
| **Carte mai viste prima** | Carte che nessuna lista aveva messo nel mazzo principale prima di questa settimana |

Il lunedì il resoconto arriva anche **sul server Discord**, in inglese, nel canale
`weekly-meta`. L'invito è in fondo a ogni pagina, accanto al link alla **pagina Instagram**,
[@starflashswu](https://www.instagram.com/starflashswu/), dove i tornei si raccontano ogni
giorno: chi ha vinto e con quale lista, i mazzi da tenere d'occhio, le carte.

## Esplora i dati

Quando la domanda non è fra quelle che le altre pagine fanno già, si costruisce qui.

Si sceglie cosa mettere sulle **righe** e, se serve, cosa sulle **colonne**: mazzo,
leader, base, aspetto, carta nella lista, mazzo o leader avversario, giocatore, set,
formato, mese, settimana, paese, organizzatore, tipo e dimensione del torneo,
piazzamento. Ogni casella legge le liste che hanno tutte e due le cose. Senza colonne si
vedono tutte le misure insieme; con le colonne si sceglie **quale misura** mostrare.

**Le domande pronte** in alto sono il modo più rapido per capire come funziona: *Chi
rende nei tornei grandi?*, *Che base scegliere per ogni leader?*, *Quali carte vincono
contro i leader più giocati?* e altre. Ognuna imposta righe, colonne e misura, e da lì si
cambia quello che serve.

- **Match minimi** nasconde le righe con troppo poco dietro.
- **Vittorie %** è sui game, come nel resto del sito; **Match %** conta i match
  interi.
- Il pulsante accanto a ogni riga la **aggiunge ai filtri**: si scende nei dati un passo
  alla volta, da un leader alle sue basi, da una base ai suoi avversari.
- **Con la carta…**, il giocatore e l'avversario sono filtri che ci sono solo qui.
- Quando le righe o le colonne sono settimane o mesi compare anche un **grafico**.
- L'indirizzo contiene tutta la domanda, quindi un'analisi si manda a qualcuno, e il
  **CSV** la porta in un foglio di calcolo.

Tre cose per non leggere male la tabella. La **Quota %** con le colonne è la fetta
*dentro quella colonna*: 10% sotto un paese vuol dire una lista su dieci di quel paese.
Le **Vittorie %** sono prudenti come nel resto del sito, e in una casella la media verso
cui si avvicinano è quella della sua riga. E una **carta** può vincere perché sta nei
mazzi forti: per sapere se è lei a fare la differenza si guarda il suo *Scarto* nella
scheda di un mazzo.

---

# La scheda di un mazzo

Si apre cliccando un mazzo ovunque compaia, e ha un indirizzo suo. In cima ci sono
posizione, rilevanza (con di quanto si è mossa la quota nell'ultima settimana), iscrizioni, vittorie,
vittorie sul meta con il loro intervallo e taglio. I filtri valgono per tutta la scheda.

## Panoramica del mazzo

Contro chi **va meglio**, contro chi **soffre**, le **carte che lo definiscono**, chi lo
gioca meglio e i piazzamenti migliori. Fra gli avversari contano sia il risultato sia
quanto li incontri: un matchup pessimo contro un mazzo che non gioca nessuno non è un
problema.

Da qui si va dritti a *Prepara un torneo* con questo mazzo già scelto, e a *Controlla la
tua lista*.

## Carte

Due tabelle, mazzo principale e sideboard, divise per quanto sono diffuse le carte:

| Gruppo | Vuol dire |
|---|---|
| **Nucleo** | In almeno l'80% delle liste. Toglierle vuol dire giocare un altro mazzo |
| **Comuni** | Fra il 33% e l'80%. La lista resta riconoscibile con o senza |
| **Flessibili** | Sotto il 33%. Qui sta la scelta di chi costruisce |

Per ogni carta: la **Diffusione**, cioè quante liste la giocano, le vittorie con **0, 1, 2
e 3 copie**, e lo **Scarto** fra chi la gioca e chi no. Qui si contano i game e non i
match, perché una carta agisce dentro il singolo game.

**Le colonne delle copie dicono quante giocarne.** Ognuna ha la percentuale di game vinti
dalle liste con quel numero di copie e, sotto, quante liste sono. Si leggono contro il
rendimento del mazzo, scritto sopra la tabella: verde vuol dire che quelle liste vincono
più del solito, rosso meno, grigio che sono troppo poche per dirlo. Se con due copie si
vince quanto con tre, la terza è un posto libero.

**Lo Scarto è la colonna da guardare.** Confronta le liste *di questo stesso mazzo* che
giocano la carta con quelle che non la giocano: *+3* vuol dire che chi la porta vince tre
punti in più, ed è tanto, perché il confronto è fra liste quasi uguali. È quasi sempre un
po' positivo, perché chi gioca le carte diffuse ha anche la lista più rifinita, quindi va
letto **contro gli scarti delle altre carte**, non contro lo zero. Al posto del numero può
esserci una frase: *la giocano tutte* e *quasi tutte* vogliono dire che non c'è un gruppo
senza con cui confrontarla, *poche liste* che la giocano in troppo pochi.

L'etichetta **Firma** segna le poche carte che distinguono questo mazzo dagli altri degli
stessi colori: carte giocate qui molto più spesso che nelle altre liste con gli stessi
aspetti del leader. Dice che la carta è *di questo mazzo*, non che lo fa vincere.

Due scelte sopra le tabelle ricalcolano tutto:

- **Fra**: tutte le liste, solo le Top 8, solo i vincitori. È il modo più diretto per
  vedere cosa distingue una lista che vince da una che partecipa.
- **Solo contro**: le stesse carte, contando solo i game contro un avversario. Una
  carta che sul campo intero sembra peso morto è spesso il motivo per cui il mazzo batte
  un avversario preciso. Sono pochi match, e la pagina lo dice.

In fondo c'è la **distribuzione degli aspetti** nella lista media: serve quando una carta
esce dal mazzo e bisogna indovinarne l'aspetto. Le percentuali sommano oltre cento perché
una carta con due aspetti conta in entrambi.

## Lista consigliata

Una lista **costruita dai risultati** del mazzo, con gli stessi filtri del resto della
pagina. Sopra la lista, **Fra** sceglie da quali liste ricavarla: tutte, solo le Top 8 o solo
i vincitori. È la stessa scelta della vista *Carte*, quindi cambiarla da una parte la cambia
anche dall'altra. *Solo contro* invece qui non conta: un mazzo si costruisce per il campo
intero, non per un avversario. Si costruisce in tre passi:

1. **i pilastri**, cioè le carte che almeno l'80% delle liste gioca;
2. **le scelte per il rendimento**: i posti che restano vanno alle carte con cui le liste
   hanno vinto di più rispetto a quelle che non le giocano, tolta l'incertezza del
   campione. Una carta al 55% su cento game passa davanti a una al 60% su due. Il punteggio
   sale per le carte che rendono di più **contro i mazzi più rilevanti**, e sale ancora di
   più se sono mazzi da cui il tuo perde. Lo spostamento è piccolo di proposito: contro un
   solo mazzo i game sono pochi, e quasi tutta la differenza che si vede è fortuna;
3. se avanzano posti, le più giocate fra quelle rimaste.

Le copie sono il numero che ha reso di più. Il main ha 50 carte, o quante ne chiede la
base: Data Vault, Thermal Oscillator e le altre che spostano il minimo sono rispettate.
Il sideboard segue la stessa regola, perché una carta che molti tengono di lato ma con cui
non si vince di più è un'abitudine, non una risposta. **Con poche liste nell'ambito è uno
spunto da cui partire**, e la pagina lo dice.

*Copia JSON per swudb* e *Copia come testo* la portano altrove; *Gioca su Karabast* la
copia e apre il simulatore, dove si incolla. Con un account, sotto c'è **quanto ne hai
già**: le copie che possiedi su quelle che servono, quelle che mancano, quanto costano, e
*Aggiungi le mancanti ai desideri*.

## Scontri del mazzo

Tutti gli avversari con rilevanza, record in match, percentuale registrata e attesa, come nella pagina
*Scontri*. Per le carte
che rendono di più contro uno di loro c'è *Solo contro*, nella vista *Carte*.

## Liste e piloti

**Chi lo gioca meglio** ordina i giocatori per titoli e Top 8 su questo mazzo. Contano
solo i tornei conclusi da 16 giocatori in su: in un torneo da dieci persone il primo posto
è un piazzamento, non un taglio superato. Sotto ci sono **tutte le liste vere**. Possono
essere meno delle iscrizioni, e la pagina dice quante mancano: sono i mazzi portati ma mai
pubblicati, o rifiutati da melee.

---

# Prepararsi a un torneo

## Prepara un torneo

*Contro la gente che mi aspetto, cosa rende, e come se la cava il mio mazzo?*

**Chi ti aspetti** è il campo. Parte dalla rilevanza nell'ambito: i primi dieci mazzi uno per
uno e tutti gli altri insieme. Ogni quota si cambia a mano — se nel tuo negozio un quinto
della sala gioca Lando, scrivi 20 — si tolgono i mazzi che non ti aspetti e si aggiungono
quelli che conosci. Il resto si adatta da solo.

**Quote di** legge il campo dai tornei di un solo paese. Cambia solo **chi incontri**: i
matchup e le vittorie restano quelli di tutto il mondo, perché i tornei di un paese sono
troppo pochi per dire come va uno scontro. Se invece metti il paese nella barra dei filtri
si restringono anche i matchup, e la pagina ti avvisa e offre di spostarlo.

Dal calendario, il pulsante *Prepara* accanto a un evento apre questa pagina già
impostata per quel torneo.

**Cosa portare** mette in fila tutti i mazzi dal migliore contro quel campo. *Vince* è la
percentuale attesa contro i tuoi avversari, *Di solito* la sua percentuale normale e
*Scarto* la differenza: quanto questo campo lo favorisce o lo penalizza. Lo scarto è
spesso piccolo, ed è normale: in un meta vario ogni avversario è una fetta piccola della
sala, e chi vince in generale resta davanti. Si allarga quando la sala è concentrata su
uno o due mazzi. I mazzi con pochi match sono nascosti e si mostrano con un tocco.

**Il tuo mazzo** mostra la stessa cosa per uno solo: quanto dovrebbe vincere, contro
quali avversari **guadagna** e contro quali **perde** punti (*Effetto*), e cosa vuol dire
in una giornata di torneo: scegli quanti turni si giocano e leggi quante volte quel mazzo
finisce con un certo record o meglio. Un turno è al meglio di tre, quindi chi vince il 55%
dei game vince un po' più del 55% dei turni. È una stima semplice, che dà a ogni turno
la stessa probabilità. *Carte contro* apre le carte che rendono di più in quel matchup.

**Allenamenti** legge i tuoi game su Karabast. Dalla pagina del tuo mazzo su Karabast
scarichi il CSV degli avversari e lo carichi qui; il file resta nella pagina e **non viene
salvato**.

- **Margine** è la differenza fra le tue vittorie e quelle di un mazzo medio contro gli
  stessi avversari. Si legge contro lo zero, non contro il 50%: se tutto l'intervallo sta
  sopra lo zero il mazzo funziona nelle tue mani, se lo comprende i game sono ancora
  troppo pochi.
- **Da provare** sono i mazzi del campo che hai incontrato meno della metà delle volte che
  la loro quota farebbe aspettare.
- **Da allenare** segna gli avversari contro cui sei indietro di almeno un game
  intero.

Su Karabast si incontra chi è online, non i giocatori di un Planetary Qualifier: il
margine misura te con quel mazzo, non se un altro mazzo sarebbe meglio. Tutto quello che
scegli in questa pagina, tranne i game di Karabast, sta nell'indirizzo: una
preparazione si manda a un compagno di squadra.

## Controlla una lista

**La tua lista va bene per il meta?** Si incolla e la pagina risponde. Vanno bene il JSON
di swudb, il testo con le sezioni Leader, Base, Deck e Sideboard, o semplici righe come
«3 Nome carta», in qualunque lingua in cui la carta è stampata. Non serve un account. *Prova con la lista di un vincitore* fa
vedere come funziona.

In cima c'è un **giudizio in una frase** e quattro numeri:

| Numero | Cosa dice |
|---|---|
| **Contro il campo** | Quanto vince questo archetipo contro i mazzi dell'ambito, con il suo intervallo |
| **Posizione nel meta** | A che posto è, e quanta gente lo porta |
| **Pilastri presenti** | Quante delle carte che quasi tutti giocano ci sono nella tua |
| **Liste quasi uguali** | Come sono andate le liste vere con almeno nove carte su dieci in comune con la tua |

I primi due parlano **dell'archetipo**, non della tua lista: due liste dello stesso mazzo
possono essere molto diverse. Gli altri due dicono quanto quei risultati parlano anche di
te. Se ti mancano molti pilastri il giudizio lo dice e va preso con cautela.

Subito sotto i numeri ci sono **i pilastri che ti mancano**, uno per uno: il nome della carta,
quante liste la giocano e in quante copie di solito. Se li hai tutti, questa parte non compare.

Sotto trovi:

- **Chi ti troverai davanti**: i mazzi più giocati e la probabilità di batterli;
- **Cosa cambiare**: carte da mettere e da togliere, tante dentro quante fuori, ognuna con
  il motivo. Entrano i pilastri che mancano e le carte le cui liste vincono di più anche
  tolto il margine d'errore; escono quelle le cui liste vincono di meno. Se i risultati
  non indicano niente di meglio, la pagina dice che non c'è niente da cambiare;
- **Le liste più simili alla tua**, con chi le ha giocate e com'è andata;
- la lista **carta per carta**: *pilastro* se la gioca almeno l'80% delle liste, *comune*
  se almeno un terzo, *scelta rara* sotto, e *non la gioca nessuno*, che non è un giudizio
  ma una carta su cui non ci sono ancora risultati;
- gli eventuali **problemi**: manca il leader, il main ha meno carte di quante ne chiede
  la base, una carta compare più di tre volte;
- con un account, quanto di quella lista possiedi già.

*Copia il link* mette negli appunti un indirizzo che contiene la lista: chi lo apre vede
lo stesso controllo, senza un account e senza che la lista venga salvata da qualche parte.
Non si può ritirare, perché la lista è scritta nell'indirizzo; per un link da spegnere quando
vuoi serve una lista salvata.

Se nel set scelto quel mazzo non è mai stato giocato, il confronto passa all'**ultima
espansione in cui lo è stato**, e la pagina dice quale.

### Le mie liste

Con un account una lista si **salva**. Resta privata, e ogni volta che la riapri il
confronto è rifatto sul meta di quel giorno. Non si modifica carta per carta: si
**sostituisce** incollando la versione nuova.

*Crea un link* la mostra a chi riceve l'indirizzo, senza il tuo nome. *Ritira il link* lo
spegne subito, e se lo ricrei è un altro.

## Confronta periodi

Due ambiti uno accanto all'altro: prima e dopo un ban, un set contro il successivo, tutti
contro le Top 8, l'Italia contro il mondo. I confronti più utili sono **già pronti** in
cima; altrimenti ogni lato ha la sua barra dei filtri.

Per ogni mazzo ci sono la rilevanza da una parte e dall'altra e lo **Scarto** in punti.
*Ordina per* passa allo scarto di vittorie. Un trattino vuol dire che lì quel mazzo non l'ha
portato nessuno: vale zero di rilevanza, ma non ha una percentuale di vittorie, perché non
giocare non è perdere.

## Dove si gioca

I paesi con almeno un evento in archivio, con quanti eventi, iscritti e luoghi. Scelto un
paese ci sono due viste: **Tornei giocati**, cioè i luoghi dove si è giocato con
l'organizzatore, e **In arrivo**, gli eventi annunciati. Da qui si confronta il meta di
quel paese con il resto del mondo e si prepara un torneo lì.

**La pagina di un organizzatore** si apre dal nome accanto al luogo, e in cima ha la
**classifica della stagione**: chi ha raccolto più punti nei suoi tornei del set in corso,
tre per ogni match vinto e uno per ogni pareggio. Un turno di riposo dà i punti di una
vittoria, come al torneo, ma resta fuori dal record, che conta solo chi si è incontrato. I
punti premiano chi gioca spesso, non solo chi vince: accanto ci sono i tornei e il miglior
piazzamento, per distinguere le due cose. Si può scegliere un set passato o *Da sempre*, e
l'indirizzo della pagina si può mandare al gruppo del negozio.

Gli eventi annunciati e i luoghi passati **non vengono accoppiati**: melee registra il
negozio, il calendario la città, e indovinare quali siano lo stesso posto sbaglierebbe
troppo spesso.

---

# L'archivio

## Tornei

**Giocati** è l'elenco degli eventi importati, con data, luogo, giocatori e vincitore; la
casella cerca per città o negozio. Dove mancano delle liste c'è scritto quante. **In
arrivo** è il calendario degli eventi annunciati, preso da swu-competitivehub.com così
come lo pubblica: se una città risulta nel paese sbagliato l'errore è nella fonte. Accanto
a ogni evento, *Prepara* apre la preparazione per quel torneo.

La pagina di un torneo ha cinque viste, ognuna con il suo indirizzo:

| Vista | Cosa mostra |
|---|---|
| **Classifica** | Tutti i giocatori con mazzo, record e lista |
| **Meta** | Com'era fatta la sala, e in cosa era diversa da quello che si giocava in quelle settimane |
| **Carte** | Le più giocate, e quelle viste qui più che altrove nelle stesse settimane |
| **Tabellone** | Il taglio finale, dai primi incroci alla finale. Solo dove c'è stato |
| **Turni** | Tutti gli accoppiamenti, turno per turno, con una casella per trovare un giocatore. Chi ha un *Bye* non aveva avversari e passa il turno: è segnato come chi ha vinto, senza punteggio |

**Il record** è vittorie-sconfitte-pareggi, taglio compreso. Un pareggio vale un punto
contro i tre di una vittoria, quindi un 4-1-1 sta sopra un 4-2. Un trattino vuol dire che
l'evento non ha pubblicato gli abbinamenti.

**Chi ha fatto il taglio è ordinato da come l'ha lasciato il tabellone**: chi vince la
finale è primo, chi la perde secondo. melee aggiorna la sua classifica solo quando
l'organizzatore chiude l'evento, e fino ad allora in testa c'è la prima testa di serie,
anche se la finale l'ha vinta un altro.

**Un torneo in corso non ha un vincitore.** Gli eventi si importano anche mentre si
giocano: finché resta aperto un round, al posto del vincitore c'è *In corso* e la
classifica è provvisoria. I match già giocati contano subito nelle vittorie; i piazzamenti
no, finché l'evento non è finito.

**La sala si confronta con il suo momento**, non con i filtri che stavi usando altrove: gli
altri tornei dello stesso set e formato, fino alla domenica di quel fine settimana, con più
peso alle settimane più vicine. Così un torneo di settembre dice la stessa cosa oggi e fra
un anno. *Più portati del previsto* e *Meno portati del previsto* elencano solo i mazzi che
**il caso non spiega**: in una sala da dodici, un mazzo che ha l'8% del campo ci sarà una
volta, nessuna o due, e nessuna delle tre dice qualcosa. Per questo nei tornei piccoli
spesso non c'è niente da segnalare, e la pagina lo scrive. Nella tabella sotto, lo *Scarto
dal campo* è colorato solo per quegli stessi mazzi.

Le vittorie di una sala sola sono **quelle vere, non corrette**: la percentuale è sui
game, con il record in match sotto. Su cinque o otto turni si leggono come un risultato,
non come il valore del mazzo.

## Decklist

Le liste che qualcuno ha davvero portato a un torneo. Si cercano per **leader**, **base** e
**Con la carta…**: con più carte insieme si ottengono le liste che le giocano tutte. La
base si cerca come la scrive il resto del sito: *Vigilance*, *Vigilance Force* o il nome di
una base rara.

In alto c'è quante liste corrispondono e **la percentuale di match vinti da quelle liste**.
È grezza: si legge contro il 50%, e su poche liste dice poco.

Compaiono solo le iscrizioni con una lista pubblicata.

### Una lista aperta

In cima: chi l'ha giocata, in quale torneo, piazzamento, record, numero di carte e
**costo**, contando le carte non foil sul mercato che hai scelto e dicendo quante copie non
hanno un prezzo. *Conta
come Vigilance* dice in quale archetipo entra il mazzo, che è diverso dalla base che il
giocatore ha davvero scelto. Si può vedere come elenco o come carte.

- **Controllala contro il meta** la porta in *Controlla una lista* senza ricopiarla.
- **Copia la lista** e **Gioca su Karabast** la portano altrove.
- **Percorso**: turno per turno, contro chi, con quale mazzo e come è finita. Serve a
  leggere un piazzamento per quello che è: 4-2 contro sei mazzi da Top 8 non è 4-2 contro
  metà classifica. Manca quando l'evento non ha pubblicato gli abbinamenti.
- **Rispetto all'archetipo**: le *scelte sue*, cioè carte che gioca meno di un terzo delle
  altre liste, le *copie diverse dal solito* e le carte che *di solito ci sono* e qui
  mancano. Il confronto è con le altre liste dello stesso archetipo, stesso set e stesso
  formato; se sono poche vale poco, e il numero è scritto.
- Nel **sideboard** la percentuale accanto a ogni carta dice quante liste dello stesso
  archetipo la tengono lì.

Quando le carte mancano, sopra la lista c'è scritto perché: **non valida** se melee l'ha
rifiutata, **letta in parte** se ne abbiamo trovate meno di quante ne dichiara, **non
pubblicata** se il giocatore non l'ha mai caricata.

## Giocatori

La classifica di chi gioca i tornei, filtrabile per nome, paese e periodo. Con un paese
diventa la classifica nazionale.

| Colonna | Come si legge |
|---|---|
| **Ultimo mazzo** | Quello che gioca adesso, non quello che ha giocato più spesso |
| **Vittorie %** | I game vinti, avvicinati alla media di tutti quando sono pochi, così chi ha giocato un torneo solo non guida la classifica. Il 50% è il giocatore medio. I pareggi non la spostano |
| **Top 8** e titoli | Solo negli eventi da 16 giocatori in su |
| **Taglio** | Quante volte l'atteso ha passato il primo taglio: 1× è quello che farebbe chiunque negli stessi tornei |
| **Eventi in positivo** | In quanti tornei ha vinto più match di quanti ne ha persi. Distingue chi arriva in fondo quasi sempre da chi ha vinto un torneo solo |

Un trattino non è uno zero: vuol dire che non c'è niente dietro quel numero.

La scheda di un giocatore ha i totali della carriera, con il **record in match** e la
percentuale sui game, l'**andamento** mese per mese, tutti
i **tornei** con piazzamento sul numero di iscritti, **cosa gioca** e come va con ogni
mazzo, i risultati **per set**, i **matchup personali** (da tre match in su) e gli
**avversari più frequenti**. I filtri in cima restringono tutto a un formato, un set o un
periodo.

I tornei di chi non ha pubblicato la lista contano nel record ma non in *Cosa gioca*, dove
sarebbero il mazzo più giocato di tutti senza dire niente.

**Chi cambia nome su melee resta lo stesso giocatore.** La pagina prende il nome che melee mostra
oggi e tiene tutti i tornei, anche quelli giocati con il nome di prima; chi lo segue continua a
seguirlo, e un vecchio link porta alla pagina giusta. Un nome appena arrivato può restare separato
per qualche ora, finché il sito non ha controllato su melee chi è. Due nomi diventano uno solo quando
melee mostra il nome nuovo su un torneo già giocato con quello vecchio, o quando la foto è dello stesso
account; mai se i due hanno giocato lo stesso torneo. Se la pagina mette insieme due persone diverse,
scrivicelo da *Segnalazioni*: si può annullare.

### Il tuo anno

Da metà dicembre a fine gennaio la Panoramica si apre con *Il tuo 2026*, o l'anno che si sta
chiudendo: si cerca il proprio nome e si ha il riassunto dell'anno in **un'immagine da
condividere**. Non serve un account; chi ha detto *Sono io* trova il suo pulsante già pronto. Lo
stesso riassunto si apre dalla pagina di ogni giocatore, e l'indirizzo è sempre il sito seguito
dall'anno, come `/2026`: vale anche per gli anni passati.

**C'è solo quello che è andato bene**: le sconfitte non compaiono, e nemmeno i match giocati, da cui
si ricaverebbero. Quello che non c'è è perché quell'anno non c'è stato, non perché manchi un dato.

| Voce | Come si legge |
|---|---|
| **Tornei vinti e top 8** | Solo eventi finiti da 16 giocatori in su, come nel resto del sito |
| **Vittorie di fila** | Match vinti uno dopo l'altro, anche da un torneo al successivo. Un pareggio giocato interrompe la serie; un bye e un pareggio intenzionale non contano |
| **Miglior risultato** | Non il numero più basso, ma quello che ha lasciato dietro più gente in rapporto agli iscritti: quinto su novecento viene prima di primo su otto. Compare solo se è nella metà alta |
| **Mazzo più giocato** | Quello portato in più tornei; a parità, quello con più match vinti |
| **Più match vinti del …%** | Sul totale di chi ha fatto almeno un torneo quell'anno |

*Condividi* apre il menu del telefono, o scarica l'immagine da computer. *Copia il link* porta alla
pagina, e chi lo riceve in una chat vede l'anteprima con il leader e i numeri principali. I motori di
ricerca non elencano queste pagine.

---

# Il formato e il sito

## Ban e rotazioni

La storia del formato, dal cambiamento più recente. Ogni riga è un annuncio, con il giorno
in cui **ha avuto effetto** e le carte che ha toccato: sospensioni, ban, riabilitazioni,
rotazioni e **uscite**, cioè i set che entrano nel pool senza aprire un set loro nei
tornei.

Toccandone uno compare **prima e dopo**: la quota di ogni mazzo nel periodo che quel
cambiamento ha chiuso contro quello che ha aperto. Sono le uniche due finestre in cui le
carte legali non si sono mosse, quindi lo scarto è l'effetto di quel cambiamento e non di
qualcos'altro successo nello stesso mese. Se dopo non si è ancora giocato, la pagina lo
dice.

## Metodo

Ogni regola del sito con il motivo per cui è quella: come si contano i pareggi, perché le
percentuali sono prudenti e di quanto, da dove viene la soglia del grigio, come nascono
rilevanza e vittorie sul meta, cosa entra nel Taglio, cosa non facciamo di proposito e in
cosa siamo diversi dagli altri siti.

## Missioni

Il sito fa molte cose e nessuno le scopre tutte il primo giorno. Le missioni te ne mostrano una
alla volta: dalla seconda giornata in cui lo apri, ogni tanto in un angolo dello schermo compare
una cosa che non hai ancora provato, **scelta da quello che usi**. Chi apre spesso lo stesso mazzo
si vede proporre di prepararci un torneo, chi guarda molte decklist di controllare la propria.

- **Fammi vedere** ti porta sulla pagina giusta e lascia lì due o tre passi da seguire. Quasi tutte
  si chiudono da sole appena hai fatto la cosa; le altre con *Fatto*. Se il riquadro copre quello
  che ti serve, premi il titolo e si riduce a una riga.
- **Salta** la toglie e non torna più. Dopo una saltata il sito tace per qualche giorno, dopo tre di
  fila per un mese.
- Se non rispondi, sparisce quando cambi pagina e quel giorno non ne arrivano altre.

Quello che hai già usato per conto tuo non ti viene proposto. In *Missioni*, nel menu, le trovi
tutte, con la spunta su quelle fatte, e puoi dire al sito di **non proportele più**.

Cosa hai usato e cosa no lo ricorda soltanto il browser che stai usando: per questo telefono e
computer vanno ognuno per conto suo.

## Notizie

Gli articoli pubblicati dall'editore, dal più recente, nella tua lingua quando sono
tradotti. Il titolo apre l'articolo sul sito ufficiale.

## Novità

Cosa è cambiato nel sito, versione per versione. Quando esce una versione nuova compare
**una riga in fondo allo schermo** la prima volta che apri il sito: si apre o si chiude, e
non torna. Le stesse note arrivano sul canale Discord. La versione che stai usando è
scritta in fondo a ogni pagina, utile quando segnali qualcosa.

## Segnalazioni e idee

Il posto dove dire che qualcosa non funziona o cosa ti servirebbe. Non serve un account: si
sceglie *Problema* o *Idea*, si scrive e si manda. Il modo più comodo è il link *Segnala un
problema in questa pagina*, in fondo a ogni pagina: il messaggio porta con sé da dove
arrivi, e se non c'entra lo si toglie. L'indirizzo email è facoltativo e serve solo per
avere una risposta.

**Quello che scrivi lo legge solo chi gestisce il sito.** Sotto il modulo c'è *Cosa è stato
chiesto*: le richieste raccolte, riscritte in un titolo, con quello che ne è stato: *da
valutare*, *in programma*, *fatto* o *non previsto*. Con un account si può dire *interessa
anche a me*, un voto a persona, e le più richieste stanno in cima.

## Il bot per Discord

Il sito risponde anche dentro Discord, sui server che hanno aggiunto il bot. Il link per
aggiungerlo, quando è attivo, è in fondo a ogni pagina.

| Comando | Cosa risponde |
|---|---|
| `/meta` | I mazzi più rilevanti del set in corso, con le vittorie |
| `/mazzo` | Come va un mazzo, con gli scontri migliori e peggiori |
| `/matchup` | Com'è andata tra due mazzi |

I nomi si scelgono dai suggerimenti mentre si scrive. I numeri sono quelli del sito per il
formato Premier e il set in corso, e ogni risposta porta alla pagina con il resto. Il bot
risponde in italiano a chi usa Discord in italiano e in inglese a tutti gli altri, e non
legge i messaggi del server.

## Il progetto

In fondo a ogni pagina c'è *Il progetto*: cos'è Starflash, chi lo fa, da dove vengono i dati, perché
si chiama così. Il sito è di appassionati e **non è ufficiale**.

## Cosa il sito sa di chi lo visita

Il riassunto completo, con per quanto tempo si conserva ogni cosa e cosa si può chiedere, è nella
pagina *Privacy*, in fondo a ogni altra.

Il sito conta **quali pagine vengono aperte**, quali funzioni si usano, da quale sito si
arriva, le ricerche che non trovano niente e gli errori che capitano. Serve a capire cosa
migliorare e cosa si è rotto.

Non usa cookie per farlo e non registra chi sei: le visite di una giornata si distinguono
con un codice che non contiene il tuo indirizzo e che cambia ogni giorno, quindi non è
possibile seguire una persona da un giorno all'altro. Gli indirizzi privati, come i link
delle liste condivise, non vengono scritti. Se nel browser hai attivato *Non tenere
traccia*, le tue visite non vengono contate.

Per scegliere le *Missioni* serve sapere cosa hai già usato, e quali mazzi e giocatori apri più
spesso: quell'elenco **resta nel tuo browser** e al sito non arriva. Il sito conta soltanto quante
volte una missione viene mostrata, seguita, saltata o completata, come per ogni altra funzione.

**Con una segnalazione** arrivano il testo, la pagina da cui scrivi, il tipo di browser e,
se la lasci, la tua email; se sei entrato, anche il tuo account. Servono a capire il
problema e a risponderti, e non vengono pubblicati.

**Un giocatore può chiedere di non comparire**, scrivendo all'indirizzo della pagina *Privacy*. Il suo
nome diventa *Anonymous* seguito da un numero e la foto sparisce, anche nei tornei importati dopo e
anche se cambia nome su melee; i suoi match restano nelle statistiche dei mazzi.

---

# Le carte

## La lingua delle carte

Il sito segue la lingua che scegli in alto, e **le carte pure**: nome,
sottotitolo, tratti, arene, rarità, nome del set e **anche l'immagine**, che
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

**Non ha una pagina sua: vive dentro le Carte.** Serve un account: senza, il
catalogo si sfoglia tutto lo stesso, ma il conteggio delle copie lascia il posto
all'invito a registrarsi.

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
moltiplicati per le copie: lo stesso prezzo della scheda della carta, quindi sul
mercato e nella valuta che hai scelto. Le copie che non hanno un prezzo **non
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

**Con l'email**, scritta per intero. Se quella persona ha un account qui con lo stesso
indirizzo, la carta compare anche a lei: la vede aprendo quella stessa carta, sotto *Ti
hanno prestato*, e nel catalogo fra le *Ricevute*. Il sito **non ti dice se ce l'ha**:
risponde sempre allo stesso modo, altrimenti chiunque potrebbe provare gli indirizzi degli
altri per sapere chi è iscritto. Per lo stesso motivo non c'è un elenco di iscritti da cui
scegliere.

**Con un nome**, per chi non vuole un account o non vuole darti l'email: rifiutare di
registrare un prestito perché la persona non si iscrive renderebbe sbagliato il registro.
Quel nome lo vedi solo tu.

**A chi hai già prestato** compare sotto la casella mentre scrivi, con quello che avevi
scritto l'altra volta. Chi avevi scelto dal vecchio elenco è lì con il nome che aveva.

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
stesse righe e può solo dire *Non è un mio prestito*: il prestito sparisce dalla sua
pagina e non torna, mentre chi l'ha segnato non viene avvisato e lo vede ancora fra i
suoi. Serve perché un indirizzo lo può scrivere chiunque, anche sbagliando.

Chi non ha mai scritto un nome nel suo account compare come *Un iscritto*: la sua email
non è un nome e il sito non la mostra a nessuno, nemmeno in parte.

## Lista dei desideri

*Desiderati*, nel menu sotto *Archivio*, raccoglie in un posto solo **quello che ti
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
copie*, o con *Aggiungi le mancanti ai desideri* sotto una lista consigliata
o controllata. Una carta singola è **in qualsiasi versione** oppure **una stampa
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

## Il catalogo

È la voce *Carte* del menu.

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
la ricerca carte del sito dell'editore: i nomi delle stampe (*Standard*, *Hyperspace
Foil*, *GC Prize Wall*) e l'ordine dei set sono i suoi.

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

### La pagina di una carta

Il nome di una carta, ovunque compaia, apre la sua pagina: la figura, con il retro dove
c'è; il **testo** nella tua lingua, quando l'editore l'ha tradotto; i chiarimenti
ufficiali, tenuti separati perché sulla carta non sono stampati; e la scheda con set,
numero, costo, aspetti, tratti e chi l'ha illustrata. Tornando indietro il catalogo è
dove l'avevi lasciato.

**Nel meta** dice chi la gioca, con la stessa barra dei filtri del resto del sito:

| Numero | Cosa dice |
|---|---|
| **Diffusione** | Quanti mazzi del campo la giocano nel mazzo principale |
| **Copie per mazzo** | La media fra chi la gioca, e quanti ne giocano il massimo. Una carta cardine si gioca quasi sempre al massimo |
| **Vittorie con** e **senza** | I game vinti dai mazzi che la giocano, e da quelli degli **stessi archetipi** che non la giocano |
| **Passa il taglio** | Quante volte l'atteso, come nella classifica |

Sotto c'è la diffusione **settimana per settimana**, che dice se la carta sta entrando o
uscendo dal formato, e la tabella dei mazzi che la giocano. Lo scarto è quasi sempre un
po' positivo, perché chi gioca una carta diffusa ha anche la lista più rifinita: si legge
contro gli scarti delle altre carte, non contro lo zero. È colorato solo quando entrambi i
gruppi hanno abbastanza mazzi.

Un **leader** non ha questa parte: non è una carta della lista, è il mazzo, e al suo posto
c'è il collegamento agli archetipi che guida.

### Il prezzo

Ogni stampa ha il suo prezzo, con il mercato da cui viene e **il giorno a cui si
riferisce**, e un grafico giorno per giorno che segue la stampa scelta.

**Il mercato e la valuta li scegli tu.** Il comando *Prezzi* sta accanto alla lingua, nel
menu, e di fianco ai prezzi stessi, dove si legge ad esempio «Cardmarket · EUR». La scelta vale per
tutto il sito e resta nel tuo browser.

| Mercato | Dove si vende | Che prezzo è |
|---|---|---|
| **Cardmarket** | Europa | la media delle vendite degli ultimi sette giorni |
| **TCGplayer** | Stati Uniti | il suo *market price*, calcolato sulle vendite recenti |

La prima volta trovi già il mercato del posto da cui leggi: Cardmarket in Europa, TCGplayer
altrove, nella valuta del paese quando è fra le sedici disponibili.

**Le due cifre possono essere molto diverse**, e di solito nessuna delle due è sbagliata: una carta
può salire negli Stati Uniti e restare ferma in Europa. Per questo i due mercati non si mescolano
mai. Se una stampa non ha un prezzo su quello che hai scelto resta senza, e la scheda della carta
ti mostra accanto quanto costa sull'altro. Su una lista intera la differenza quasi sparisce,
perché alcune carte costano di più da una parte e altre dall'altra.

Sotto il prezzo grande trovi **da quanto è in vendita**, cioè l'offerta più bassa, che può essere una
copia rovinata o in un'altra lingua. Per Cardmarket ci sono anche la **tendenza** e la **media di
30 giorni**: quando la media dei sette giorni è lontana da quella dei trenta, il prezzo si sta
muovendo. Se una carta cara non è stata venduta in tutta la settimana, al posto della media vedi
l'offerta più bassa.

Le valute diverse da quella del mercato sono convertite al cambio BCE di oggi, anche per i giorni
passati: così la linea racconta la carta e non i movimenti del cambio. Lo storico parte dal primo
giorno raccolto, e quello di Cardmarket è più corto perché il suo listino non conserva i giorni
passati. Quando un prezzo manca, quasi sempre quella stampa esiste ma nessuno l'ha venduta di
recente; su Cardmarket può anche succedere che più stampe abbiano lo stesso nome e non si possa
dire quale sia, e allora il prezzo non viene indovinato.

---

# Per chi gestisce il sito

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
- *Prezzi Cardmarket* — aggiorna i prezzi dai due file che Cardmarket pubblica una volta al
  giorno. **I giorni passati non si recuperano**: il file contiene solo quello di oggi, quindi un
  giorno saltato resta un buco nel grafico. Se il file riconosce molte meno carte del solito il job
  si ferma e lascia i prezzi che c'erano.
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

**Uso.** Chi apre il sito e cosa ci fa, negli ultimi 7, 30 o 90 giorni, sempre
confrontato con il periodo prima: visite, pagine aperte, quota da telefono, pagine e
mazzi più visti, da dove si arriva, funzioni usate, **pagine che non esistono**,
**ricerche senza risultati** e **risposte lente**, cioè le richieste che hanno fatto
aspettare più di qualche secondo. Una visita è una persona in un giorno: chi torna
domani conta di nuovo, perché il sito di proposito non collega un giorno all'altro. Le
tue visite si tolgono scegliendo *Senza account* o *Con un account*.

Tra le funzioni usate ci sono anche le **missioni**, con quante volte ognuna è stata mostrata,
seguita, saltata e completata: una che tutti saltano va riscritta o tolta. Per leggerle come le
vedono gli altri, in fondo alla pagina *Missioni* chi gestisce il sito trova **Provale tutte**: le
propone una dopo l'altra, anche quelle già fatte, e quelle prove non entrano nel conteggio.

In cima ci sono gli **errori aperti**. Ogni problema è una riga sola, con quante volte
è successo, la prima e l'ultima, e se è capitato nel browser, nel server delle pagine o
nell'API. *Copia tutti* li mette negli appunti già pronti da dare a chi li corregge;
*Segna come risolto* li toglie, e se uno ricapita torna in cima da solo.

**Il resoconto del sito** (*Site report to Discord*) scrive ogni mattina sul canale di
chi gestisce, non su quello della comunità, **gli errori nuovi**; il lunedì aggiunge le
visite della settimana e le pagine più viste. **Avvisa anche se la copia notturna del database
non è stata fatta**, dicendo di che giorno è l'ultima. Una mattina senza niente da dire non manda
niente, così il messaggio che conta non è quello che tutti hanno imparato a saltare.

**Segnalazioni.** Chi ha il permesso *feedback.manage* trova nella pagina *Segnalazioni e
idee* anche i messaggi ricevuti, prima quelli ancora da valutare; ognuno arriva subito anche
sul canale Discord di chi gestisce. **Un messaggio diventa pubblico quando gli si dà un
titolo**, e gli altri leggono solo quello e lo stato: il testo può contenere nomi e indirizzi,
quindi il titolo va riscritto e non copiato. Svuotandolo torna privato.

**Il riassunto del lunedì** (*Weekly mail to the readers who asked*) parte dopo la chiusura del weekend, solo a chi
l'ha chiesto e solo se si è giocato. Rilanciarlo non lo manda due volte alla stessa persona:
riprende da chi è rimasto senza.

**Utenti, Ruoli, Permessi.** Un utente ha un ruolo, un ruolo porta con sé una
lista di permessi. Per dare un accesso in più si modifica il ruolo, non l'utente.

Creando un utente **la password si lascia vuota**: la persona riceve una mail con
un link e la sceglie da sé, così nessuno amministra una password che non è la
propria. Il link vive tre giorni; scaduto, dalla pagina di modifica dell'utente
si manda un nuovo invito — e il link precedente smette di funzionare.

Finché non ha scelto la password, l'account esiste ma non entra. Chi ha perso la
propria la rifà da sé con *Password dimenticata?* nella pagina di accesso: quel
link vale un'ora e, una volta usato, chiude tutte le sessioni aperte.

## Pagina Instagram

Il sito scrive da solo i **post** e le **storie** per Instagram, con le immagini e il testo, dai
dati che ha in quel momento. La pagina è visibile solo a chi ha il permesso. Tutto è in
inglese, con una riga in italiano in fondo al testo dei post. Ogni immagine porta in fondo il
nome del sito e il suo indirizzo, e quelle dei post hanno anche una descrizione a parole per chi
non le può vedere.

**Un giorno alla volta.** In alto ci sono i giorni, ognuno con quanti post e quante storie ha e
quanti sono ancora da pubblicare. Scegliendone uno si vedono insieme i suoi post e le sue storie.
*Scrivi post e storie* prepara tutto quello che quel giorno ha da dire; se qualcosa c'è già
diventa *Scrivi quello che manca* e non tocca il resto, nemmeno un testo cambiato a mano. Con un
account collegato, *Pubblica tutto* fa uscire subito tutto quello che resta di quel giorno, prima
i post e poi le storie.

**I post** sono tre al giorno, tutti i giorni, e parlano quasi sempre di Premier. A pranzo e la sera
seguono i tornei. Il pomeriggio e il weekend, mentre i tornei si stanno giocando, sono per quello
che si legge volentieri in qualunque momento.

| Giorno | A pranzo | Il pomeriggio | La sera |
|---|---|---|---|
| Lunedì | La top 8 del torneo più grande del weekend, con le liste dei primi quattro | Quanto costa una top 8: la lista più economica del weekend e le più care | Il weekend intero: quanti tornei ha vinto ogni leader, poi tutti i vincitori |
| Martedì | Le carte che nessuno si aspettava nelle liste migliori del weekend, e chi le ha giocate | Chi sale e chi scende rispetto al weekend prima | Le liste vincenti carta per carta, e le carte che hanno in comune |
| Mercoledì | Una settimana sì e una no, come ha vinto qualcuno, turno per turno. Altrimenti le carte che fanno vincere uno dei mazzi più giocati | Le carte che tutti tengono in sideboard | Le top 8 raggiunte con leader che non gioca quasi nessuno, con le liste |
| Giovedì | Uno dei mazzi più giocati contro gli altri: chi lo batte e chi batte | Il mazzo che è cambiato di più da quando è uscito il set, weekend dopo weekend | Le carte che fanno vincere uno dei mazzi più giocati |
| Venerdì | Dove si gioca nel weekend | Il mazzo che ogni paese gioca più degli altri paesi. Altrimenti un leader e tutte le sue basi: quale si gioca e quale vince | Un mazzo che giocano in pochi e che vince, con la sua lista migliore |
| Sabato | Con che risultato si entra in top 8, oppure quanto costa perdere il primo turno | Chi ha vinto più tornei negli ultimi dodici mesi | Chi ha vinto quel giorno, più chi ha vinto nel resto della settimana |
| Domenica | Un mazzo da indovinare da sei carte | Lato chiaro contro lato oscuro, oppure com'era il meta un anno fa | Le carte più giocate disegnate dallo stesso illustratore |

I vincitori della domenica escono il lunedì, che racconta il weekend intero.

**Due post vicini non si somigliano.** Sulla pagina stanno uno accanto all'altro, quindi prima di
scriverne uno il sito guarda quelli intorno: non mette in copertina un leader che c'era già nei due
giorni prima o dopo, non ripete lo stesso tipo di post per quattro giorni e non fa due copertine di
fila disegnate allo stesso modo. Se l'argomento di quell'ora somiglierebbe a un vicino, passa al
successivo. Le notizie fanno eccezione: chi ha vinto si dice comunque, anche se ha la faccia di ieri.
Anche i titoli e le frasi cambiano a turno.

**Quello che cambia piano non si ripete.** Con che risultato si entra in top 8, il primo turno
perso, lato chiaro contro lato oscuro, chi ha vinto di più, le sideboard, l'Eternal e il meta di un
anno fa tornano solo dopo quattro settimane; al loro posto esce il secondo argomento di quell'ora.

**Alla fine dell'anno**, dal 28 al 31 dicembre, a pranzo esce il riassunto dell'anno, un capitolo al
giorno: i leader, i giocatori, i tornei più grandi e i numeri.

Quando un argomento non ha abbastanza dati, al suo posto ne esce un altro, e i post dello
stesso giorno non parlano mai della stessa cosa. Nei primi giorni di un set nuovo può non
esserci ancora niente da dire. I post su un solo mazzo non tornano sullo stesso per quattro settimane. Chi ha vinto
con un mazzo mai pubblicato è nell'elenco, ma non ha un'immagine sua.

**Intorno a un torneo grande** la settimana cambia da sola. Il venerdì prima esce *What to expect*:
i mazzi più giocati adesso, quelli che vincono di più e quelli in crescita. Il martedì dopo esce chi
è passato: quanti hanno portato ogni mazzo e quanti di loro hanno superato il primo taglio. Il
colore c'è solo dove la differenza è troppo grande per essere fortuna. Il mercoledì esce il percorso
di chi ha vinto. Prima di giocarlo, un torneo è grande se è un Sector, un Regional o un Galactic in
Premier; dopo, se i giocatori erano almeno duecento.

**Il percorso di chi ha vinto** mostra ogni turno con l'avversario, il suo mazzo, come si è
piazzato e il risultato. Fuori dai tornei grandi esce solo se c'è qualcosa da raccontare: un leader
che non gioca nessuno, chi ha perso il primo turno, chi ha ritrovato l'unico che l'aveva battuto e
ha vinto.

**Un leader che non gioca nessuno** è in meno di una lista su cento del set, e la top 8 conta solo
nei tornei da ventiquattro giocatori in su: in quelli più piccoli ci arriva quasi metà della sala.

**Quanto vale un risultato** si legge su dodici mesi di tornei Premier con una top 8, divisi per
numero di turni. *4-2* sono quattro vittorie e due sconfitte, *4-1-1* quattro vittorie, una sconfitta
e un pareggio: il pareggio vale un punto, e spesso è quello che decide. I risultati fatti da meno di
cento giocatori non compaiono.

**Quanto costa una lista** è la somma dei prezzi di Cardmarket, in euro, per le versioni normali
delle carte, con leader, base e sideboard. Una lista con una carta senza prezzo resta fuori, perché
sembrerebbe più economica di quello che è. Mercato e valuta dei post sono sempre questi, anche se sul
sito ne hai scelti altri: un'immagine è uguale per chiunque la guardi.

**Un prezzo che sale** ha bisogno di qualche giorno di storico su Cardmarket: finché non c'è, al suo
posto esce un'altra curiosità.

**Lato chiaro e lato oscuro** sono i leader Heroism e i leader Villainy. Il titolo dice che uno dei
due sta vincendo solo se la differenza fra gli scontri diretti è troppo grande per essere fortuna.

**Il numero accanto a un mazzo** nei post è la *Rilevanza* della classifica, e le percentuali di
vittorie sono sui game, come nel resto del sito.

**Il mazzo di un paese** non è il più giocato, che sarebbe lo stesso quasi dappertutto: è quello
che lì si gioca più che negli altri paesi messi insieme. Accanto alla sua quota c'è quella che ha
altrove, ed è il confronto fra le due che conta. Un paese dove la differenza può essere un caso
resta fuori.

**Le storie** sono di due tipi.

- **Una per ogni vincitore di un torneo**, di qualunque formato e dimensione, con la sua lista
  se è pubblicata. Esce al primo giro dopo che il torneo è finito. Chi ha vinto con un mazzo che
  nessuno conosce non ne ha una.
- **Le curiosità**: uno scontro fra due mazzi, una carta, un prezzo, chi ha vinto senza perdere
  un game, un leader che non gioca nessuno arrivato in top 8, l'unico che ha battuto un campione,
  chi ha perso il primo turno e ha vinto il torneo, la carta di una lista vincente che le altre dello
  stesso mazzo non hanno, il mazzo che un paese gioca più degli altri, chi vinceva un anno fa, un
  mazzo poco giocato che vince, quante probabilità dà un risultato, la top 8 più economica del
  weekend, una carta su cui i suoi giocatori non sono d'accordo (due copie o tre?), due giocatori che
  si incontrano sempre, una carta del prossimo set, chi vince più tornei. Ne escono cinque al giorno
  dal lunedì al venerdì e tre nel weekend, e finché c'è qualcosa da dire il tipo cambia ogni volta.
  Due giocatori sono raccontati come rivali solo se sono pari: nessuno finisce sulla pagina perché
  perde.

**Le liste** nelle immagini hanno sempre lo stesso ordine: unità di terra, unità spaziali,
eventi e migliorie, ognuna dal costo più basso al più alto. Il numero nel cerchio è il costo,
quello in fondo alla riga le copie, quello accanto al titolo le copie di tutto il gruppo.
Accanto alle carte che quasi nessun altro gioca c'è un segno con una percentuale: è la parte delle
altre liste dello stesso mazzo che ha quella carta, nel mazzo o nella sideboard, e in fondo
all'immagine c'è scritto quante sono. `0%` vuol dire che quella carta la gioca solo chi ha fatto
la lista. Il segno manca quando le altre liste sono troppo poche per dire che cosa è normale, e
in Limited, dove nessuno sceglie le carte che apre. *What makes it different* mostra le carte che quella lista gioca e le altre dello stesso mazzo
quasi mai, e quelle che le altre giocano e lei no.

**Quando escono.** Gli orari sono di Roma.

| | Lunedì-venerdì | Sabato e domenica |
|---|---|---|
| Post | 13:30, 17:30 e 21:30, scritti alle 12:15 | gli stessi, ma il sabato l'ultimo è alle 23:15 |
| Storie dei vincitori | 10:45, 13:45, 16:45, 19:45, 22:45 | gli stessi |
| Curiosità | 9:00, 12:00, 16:00, 19:00, 22:00 | 9:00, 12:00, 16:00 |

Fra le 12:15 e l'uscita si può cambiare il testo di un post, *Riscriverlo* con i dati
aggiornati o *Saltarlo*. Le storie dei vincitori escono appena scritte; le curiosità di oggi si
possono scrivere prima, per leggerle, ed escono comunque alla loro ora. I tornei americani del
sabato sono ancora in corso alle 23:15 e finiscono nel post del lunedì. Instagram accetta un numero limitato di
uscite al giorno: se i vincitori sono di più, le ultime storie aspettano il giro dopo, e i post
escono comunque.

**Le raccolte in evidenza.** Le storie durano un giorno, ma si possono tenere sul profilo in una
raccolta per weekend. Prima dei vincitori esce una storia con le date, che fa da copertina. Le
raccolte si creano solo dall'app di Instagram: dal profilo, *Nuovo*, poi dall'archivio quella
storia e i vincitori che la seguono, e come nome il weekend.

**Partire con una pagina già piena.** Il job *Fill the Instagram page and Discord* pubblica in una volta
fino a sette giorni già passati: i post di quei giorni, dal più vecchio, e le storie di tutti i
vincitori. Non pubblica le curiosità né *Dove si gioca*, che parlerebbe di un weekend finito, e
non pubblica niente due volte. Se le uscite sono più di quelle che Instagram accetta in un giorno,
le ultime storie restano da pubblicare e si rilancia il job il giorno dopo.

**Gli stessi post e le stesse storie escono anche su Discord**, da soli e alla stessa ora, nel canale
collegato in fondo alla pagina. Vale anche quando su Instagram si pubblica a mano: quello che è già
uscito là esce lo stesso su Discord, una volta sola, e poi porta la scritta *Su Discord*. Quello che
si salta non esce da nessuna parte. Lì il testo è solo in inglese, con un link alla pagina del sito
che continua il discorso al posto dell'ultima immagine. I vincitori sono raccolti dieci per
messaggio, e nel mazzo da indovinare la risposta resta coperta finché non si tocca. Il canale si
collega con l'indirizzo di un webhook, che si copia dalle sue impostazioni: i passi sono nella
pagina. Un canale appena aperto si può riempire con il job *Fill the Instagram page and Discord*.

**Senza un account collegato su Instagram non esce niente da solo.** Post e storie si scrivono lo stesso:
con *Prendi le immagini* e *Copia il testo* si pubblicano a mano, e *L'ho pubblicato io* evita
che un post o una storia escano una seconda volta. Dal telefono le immagini si passano direttamente all'app di
Instagram. Quando si collega un account, le storie più vecchie di ieri restano dove sono.

**Collegare l'account** richiede un profilo professionale di tipo business e un token, che si
genera nel sito di Meta: i passi sono scritti nella pagina. Il token viene conservato cifrato,
non si può rileggere e si rinnova da solo. Se qualcosa non esce, la pagina dice perché e
*Pubblica adesso* riprova, senza pubblicarlo due volte. Instagram non permette di mettere un
link su una storia pubblicata così: chi vuole il sito lo trova nel profilo.

## Chi chiede di non comparire

Si fa dal server, con `node ace players:hide` e il numero che sta nell'indirizzo della pagina del
giocatore; va bene anche quello di prima che cambiasse nome. Non si torna indietro: il nome vero non viene conservato, solo un'impronta che permette
agli import di riconoscerlo. Le pagine già aperte da poco lo mostrano ancora per un quarto d'ora. I
post di Instagram e di Discord che lo nominano vanno tolti a mano.

Se cambia nome su melee il sito lo riconosce e lo tiene nascosto, ma solo dopo aver controllato chi è:
al primo torneo con il nome nuovo può comparire per qualche minuto dopo l'importazione.

## Giocatori che hanno cambiato nome

Se ne occupa il lavoro *Players who changed name*, da solo: dopo ogni importazione cerca su melee i
nomi mai visti, e di notte rilegge i tornei che non ha ancora controllato, dai più grandi. Fa una
richiesta ogni cinque secondi, si ferma dopo sei ore e la notte dopo riprende da dove era. Quello a
cui melee non risponde passa in fondo, così non trattiene il resto. Dalla pagina
dei lavori si può lanciare a mano, con *yes* in *Past tournaments* per rileggere anche il passato.

Se due persone diverse sono finite insieme, si dividono dal server con `node ace players:split` e il
numero che sta nell'indirizzo della pagina. Annulla l'ultima unione di quel giocatore; ripetuto, quella
prima. Ognuno riprende il suo nome e i suoi tornei, e i due non verranno più uniti. Se intanto era nata
un'altra pagina con quel nome, torna insieme alla sua; solo se i due hanno giocato lo stesso torneo sono
due persone, e accanto al nome resta il numero della pagina. Chi ne seguiva uno continua a seguire quello
rimasto.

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

---

## Se qualcosa sembra sbagliato

**Un mazzo compare due volte con basi diverse.** Non è un doppione: leader + base
sono l'archetipo, e lo stesso leader su due basi è due mazzi.

**Un mazzo senza leader né base, in un torneo a cui qualcuno ha partecipato.**
Non è un errore di lettura: quella persona si è iscritta senza registrare una
lista, oppure la lista che ha registrato è rotta all'origine e melee stessa la
dà per non valida. Il risultato del torneo resta, il mazzo no — ed è contato
fra le *liste mancanti*.

**Un leader o una carta senza immagine.** Il nome non ha trovato riscontro nel
catalogo — di solito perché la fonte lo scrive diversamente. Rilanciare *Import
catalogo carte* risolve i casi noti; se resta, va segnalato.

**Un archetipo che non conosci in fondo alla classifica.** Con una sola iscrizione
un mazzo entra comunque nella tabella. I numeri smussati e il grigio servono
proprio a impedirgli di sembrare più di quello che è.

**Le percentuali non tornano con quelle di un altro sito.** Controlla tre cose,
nell'ordine: il set, il formato, e se l'altro sito conta i match. Qui le percentuali sono
sui game, e i pareggi non le spostano: chi conta i match, o dà mezza vittoria a ogni
pareggio, trova numeri un po' diversi dagli stessi tornei.

**Il prezzo di una carta non è quello che paghi tu.** Guarda prima di tutto da quale
mercato viene: è scritto accanto, e si cambia da lì. Resta comunque una media delle
vendite: la copia che trovi dipende da lingua, condizioni e spedizione.

**La mail di conferma non arriva.** Guarda nella posta indesiderata, poi
riprova ad accedere: se la password è giusta la pagina offre di rimandare il
link. Il tasto risponde allo stesso modo qualunque indirizzo tu abbia scritto —
non è un modo per scoprire chi ha un account qui — quindi se dopo il secondo
tentativo non arriva nulla, controlla di aver scritto bene l'indirizzo
registrandoti di nuovo. La pagina mostra l'indirizzo a cui ha scritto.

**Il link dell'invito non funziona più.** Vale tre giorni e si consuma al primo
uso; se ne è stato mandato un altro nel frattempo, il primo è già stato
annullato. Se ne chiede uno nuovo, non si recupera il vecchio.
