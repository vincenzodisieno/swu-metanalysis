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
