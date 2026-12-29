# Starflash

A competitive meta analysis site for the Star Wars: Unlimited trading card game,
live at **[starflash.app](https://starflash.app)**.
It started out as `metanalysis`, which is still the name of this repository.

It collects tournament results from melee.gg every week, resolves every deck
against the full card catalog, and answers the questions players ask between
rounds: what am I going to face, what actually wins, how does my deck do against
the field I expect, and which cards am I still missing to build it.

Unofficial fan project, not affiliated with Fantasy Flight Games, Asmodee, Lucasfilm
or Disney.

## What it does

- **Overview**: the format in six sentences (what is played most, what beats it,
  what wins and nobody plays, what is growing), each shown only when the data can
  back it, and a map of every deck by relevance and by win rate against the field.
- **Meta table and matchup matrix**: every archetype (leader + base) ranked by
  relevance (recent share times win rate) and by a win rate weighted against the field, with confidence intervals,
  and how many times as often as any deck it makes each event's real cut (top cut,
  or day 2). Matchups show the recorded rate, and their colour fades when few
  matches are behind it.
- **Explore**: a pivot over every registered deck. Any two of deck, leader, base,
  card, opponent, player, week, country, organizer, event size and more against any
  figure, with a chart over time and a CSV.
- **Check a list**: paste a decklist and read how its archetype does against the
  field, how close the list is to the ones that win, who it is favoured against, and
  which cards to add and cut, each with its reason.
- **Event preparation**: pick the field you expect, or read it off one country's
  events, and see how each deck fares against it; upload a deck's Karabast games to
  see how you do against an average deck and what you have not tested enough.
- **Archetype pages**: matchups, card by card results, the best pilots, and a
  suggested decklist: the cards nearly every list runs, then the ones whose lists
  measurably do better, above all against the decks most likely to be met.
- **Trends, comparisons and a weekly report** across sets, bans and rotations.
- **Tournaments, decklists, players and organizers**, and a **card catalog** with
  full-text search in every language, prices from Cardmarket and TCGplayer in the
  currency the reader picks, and a personal collection, loans and wishlist.
- **For whoever plays every week**: follow decks and players, claim your own results, and
  get them on the overview and, if you ask, in a Monday mail; season standings for every
  organizer; a list check you can send as a link; slash commands for Discord servers; and a
  page to report a bug or ask for a feature.
- **A year in one picture**: any player's events, wins, favourite deck and best finish, drawn
  to be shared, with nothing about what they lost.
- **Its own monitoring**: page views without cookies or identifiers, and every error
  from the browser, the page renderer and the API in one list, posted to Discord
  each morning.
- **Its own Instagram page**: three posts a day and a story for everybody who wins a
  tournament, written from the same figures as the pages and drawn by the site itself.

The interface is in Italian and English, and every page is built to work on a
phone at 390px.

## How the numbers work

Win rates count games, and a draw moves nobody's: a 1-1 is one game won and one
lost, and a draw agreed before playing counts as no match at all. What a
tournament gave somebody is written in matches, draws included, because matches
are what gives the points.

A deck seen in three games should not top the table, so win rates are shrunk
toward 50% with a Bayesian prior sized from the spread of the whole field; both
the raw and the smoothed rate are returned. The "meta win rate" weighs each
matchup by how often you will meet that opponent, shrinking each matchup's
departure from the deck's own record so thin evidence moves it little.
A deck's relevance halves the weight of a list for every week behind the newest one, the
rate that best foresaw the week after over seven past sets. A tournament's own page compares
its room with the field of those weeks, and names only what chance cannot explain.
Ranking by relevance and ranking by win rate stay two separate sorts on purpose:
one answers "what will I face", the other "what wins".

The full method, written for players, is in [docs/guida-calcoli.md](docs/guida-calcoli.md)
(Italian) and on the site's method page.

## Architecture

pnpm workspace orchestrated by Turborepo.

**Backend** (`backend/`): AdonisJS 7, TypeScript, PostgreSQL through Lucid,
VineJS validation, Japa tests.

- Requests flow `Controller → Manager → Model`: controllers hold no logic,
  managers own queries and writes, transformers pick response fields from one
  shared field list per model.
- One database transaction per request, opened by middleware and carried in
  `AsyncLocalStorage`, so managers never thread a `trx` argument.
- Public reads are answered from a cache in the web process, keyed by address
  and language (and by reader where the answer depends on who reads it), and
  computed again in the background when an import ends, so no visitor waits for it.
  The pages are rendered server-side, so no browser or proxy cache sits between them
  and the API, and the statistics read every match in the archive.
- Background jobs on a database-backed queue, in two queues so the Chromium
  scraper never blocks catalog and price imports. Progress goes
  `pg_notify` → web process → Server-Sent Events → a live toast in the browser.
- The scraping pipeline uses Playwright against melee.gg: standings, pairings
  per round, then each decklist, persisted one tournament per transaction so a
  bad event does not lose the batch.

**Frontend** (`frontend/`): SvelteKit with Svelte 5 runes, Tailwind v4,
Paraglide i18n. The API client is typed end to end from the backend's routes
(Tuyau): no hand-written request types.

**Delivery**: GitHub Actions builds the images to GHCR and deploys them to a
two-node Docker Swarm on Hetzner. Every night the database is copied with
restic to the disk of the node it does not live on. The deploy holds no stored credential: it
proves itself to OpenBao with the OIDC token GitHub mints for the run, and the
role only answers to the `master` branch of the private repository. The servers are built by
[swarm-terraform](https://github.com/vincenzodisieno/swarm-terraform) and
[swarm-ansible](https://github.com/vincenzodisieno/swarm-ansible).

This public repository is a copy of the private one where CI/CD runs, so its
Actions are disabled.

## Running it locally

Requires Node 22+, pnpm and a reachable PostgreSQL.

```bash
pnpm install
cp backend/.env.example backend/.env
(cd backend && node ace generate:key)
```

Fill `DB_*` and `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env` (the seeded
superuser holds every permission), then:

```bash
pnpm dev
```

That runs migrations and seeders, then the API, both queue workers and the
frontend. Other commands:

```bash
pnpm build    # production build
pnpm lint     # eslint + prettier --check
pnpm check    # svelte-check + tsc --noEmit
pnpm test     # backend unit and functional tests
```

Tests run against the dev database inside a transaction that is rolled back
after each test, so nothing they write is left behind.

## How it was built

I built this with [Claude Code](https://claude.com/claude-code) as a pair
programmer, and the history says so: commits it co-wrote carry a
`Co-Authored-By: Claude` trailer. [CLAUDE.md](CLAUDE.md) is the brief it works
from (architecture, conventions, and the mistakes not to repeat) and doubles as
the developer guide for anyone reading the code. What to build, how the
statistics should behave, the architecture and the infrastructure are my
decisions; the test suite and strict type checks are there so the result does
not rest on trust.
