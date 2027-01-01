# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Star Wars: Unlimited competitive **meta analysis** app: it scrapes tournament
results from swu-competitivehub.com / melee.gg, persists tournaments → entries
(one player's deck at one event) → rounds → matches, resolves every card name
against the publisher's own card catalog, and ranks deck archetypes (leader + base) by
a combined meta-share / win-rate score.

**The site is called Starflash** (`app_name` in the message catalogs, `MAIL_FROM_NAME` for the
mails) since 2.3.0. Everything nobody sees keeps the old name, `metanalysis`: the repository,
the database, the stack, the images, the browser's storage keys. The logo is three files in
`frontend/src/lib/assets/`: `logo.svg` for the site and the browser tab (made for small sizes),
`emblem.svg` for the large lit drawing on the Instagram pictures, and `logo-flat.svg`, whose two
flat colours those pictures replace with their own to sign themselves.

`README.md` is the project's front page for whoever opens the public copy (see
"The public copy" below): what the site does, how the numbers work, the
architecture. Keep it true when one of those changes. `frontend/README.md` is
the untouched `sv create` default — ignore it.

## Commands

Run from the repo root; Turborepo fans each task out to both workspace packages.

```bash
pnpm dev          # db:setup, then API, both queue workers, and the frontend
pnpm build        # production build, both packages
pnpm lint         # eslint + prettier --check
pnpm check        # svelte-check (frontend) + tsc --noEmit (backend)
pnpm test         # backend Japa tests
pnpm db:setup     # migrations + seeders only
```

`pnpm dev` starts **two** workers, not one. `ImportMeleeTournaments` declares
`queue: 'scraper'` - it holds a Chromium, so it must not sit in front of the
price and catalog imports and must not run several at once - and a worker only
serves the queues it is told to. With the `default` worker alone a melee import
dispatched from the UI stays queued and nothing says so.

Ports come from `.env`: the API reads `PORT`, and the frontend reads
`FRONTEND_PORT` (Vite's own 5173 when unset). Both files are gitignored, so a
machine that already has something on those ports moves them without touching a
tracked file.

Scope to one package with `--filter`, and run ace commands through it:

```bash
pnpm --filter backend exec node ace <command>
pnpm --filter backend exec node ace test functional --files="roles.spec.ts"
pnpm --filter backend exec node ace test --tests="lists roles"
```

Suites are `unit` (`tests/unit/`, 2s timeout) and `functional`
(`tests/functional/`, 30s). Every test runs inside a global DB transaction that
is rolled back afterwards (`tests/bootstrap.ts`), against the normal dev
database — there is no separate test DB, and it nests correctly with the app's
own per-request transaction.

Setup needs Node 22+, pnpm 11.5.1, and a reachable PostgreSQL. Copy
`backend/.env.example` → `backend/.env`, run `node ace generate:key`, fill
`DB_*` and `ADMIN_EMAIL`/`ADMIN_PASSWORD` (the seeded superuser holds every
permission).

## Two code-generation steps you must not fight

1. **`backend/database/schema.ts` is generated** by `node ace migration:run` and
   is marked DO NOT EDIT. It emits one `<Entity>Schema extends BaseModel` class
   per table with every column declared. Models in `app/models/` extend that
   generated class and only add what generation cannot infer: narrowed types
   (`declare zone: DeckZone`), JSON `prepare`/`consume` columns, and relations. Customize generation via `database/schema_rules.ts`, never by
   hand-editing `schema.ts`.
2. **`backend/.adonisjs/`** holds the generated controller registry
   (`#generated/controllers`, used by `start/routes.ts`) and the Tuyau client
   registry the frontend imports as `$api-registry`. Both only regenerate on
   commands that fully boot the app — `node ace serve` or `node ace test` —
   and only `serve` reliably fills in the request types a new route's
   validator gives: after adding a validated route, run `pnpm dev` once before
   trusting the frontend's `body` types. So:
   after adding a controller or route, run `pnpm dev` or
   `pnpm --filter backend test` **before** running one-off ace commands
   (`migration:run` etc.), which otherwise crash on a route referencing an
   unknown controller. The frontend also won't see a new endpoint's types until
   this regenerates.

## Backend architecture

```
Request → Controller → Manager → Model
                     ↳ Transformer (response shape)
                     ↳ Validator (input shape)
```

Controllers hold no business logic — instantiate a manager, call one method,
`serialize(...)` the result (`tournaments_controller.ts` is the reference).

**Manager hierarchy** matters when adding one:

- `ReadManager<Model>` — `list` (paginated, filtered) + `get`. Read-only
  resources (tournaments, players) extend this directly.
- `BaseManager<Model, CreateValidator, UpdateValidator>` extends it and adds
  `create`/`update`/`delete`, including automatic many-to-many `sync` for any
  key declared in `protected relations`.

Declare `protected filters` as composable `Filter<Model>` functions from
`app/managers/filters.ts` (`equals(...)`); `list()` folds them over the query.
Override `protected preload(query, context)` for relation preloading or raw
computed columns, branching on the `'list' | 'get' | 'update'` context — see
`TournamentManager.preload`, which adds a `missingDecks` raw subquery on every
context and preloads entries and rounds only on `get`.

`search([...columns])` also exists but is **not** a list filter: it backs the
type-to-search `Autocomplete` pickers only, so it is declared on `RoleManager`,
`UserManager` and `PermissionManager` and nowhere else. Do not add it to a new
resource to give its table a search field.

The card catalog is the one list with a search box, and it does not use
`search()`: `textSearch` in `app/managers/catalog_query.ts` matches every word
against a card's whole text in every language, and `CATALOG_MODIFIERS` there
carries the filter panel (JSON-array fields go through a modifier's `where`).
`collection` narrows the catalog to the signed-in reader's copies or loans; the
owner is set from the session with `CardManager.forOwner`, never read from the
request. The shared vocabulary - aspects, collection views, facet routes - is
`app/constants/catalog.ts`.

**Validate a request body in the controller** with `request.validateUsing(...)`,
even when the manager validates again: the Tuyau registry types the client's
`body` from that call alone, so a controller that hands `request.body()` straight
to its manager leaves the frontend with no body type and a type error at every
call.

**Field arrays are the single source of truth** for what a client may write vs.
read. Each model file exports `<ENTITY>_CREATE_FIELDS` / `<ENTITY>_READ_FIELDS`;
transformers `this.pick(resource, THOSE_FIELDS)`. Never repeat a key list inside
a transformer.

**Transactions**: `transaction_middleware` opens one transaction per HTTP
request and commits it on success, rolls back on any error or `>= 400`
response. `openTransactionsLast` (`start/transactions.ts`) adds it to every
route of the API group, as the last thing before the controller: whatever needs
a connection of its own - limiters, authentication, a cached answer being
computed - must never run while the request already holds one, or a dozen
requests at once wait for each other and the API freezes. The two routes that
count visits and errors write on their own connection, so they sit outside that
group and open none. `transaction_service` stashes it in an
`AsyncLocalStorage`, so managers pick it up implicitly — you never thread a
`trx` argument through calls. Outside a request (jobs, seeders, ace commands)
`getTransaction()` throws unless you wrap the call yourself:
`transactionService.runWithTrx(await db.transaction(), () => manager.import(...))`.

**Response cache**: `public_cache_middleware` serves the public GET routes from
`response_cache_service`, an in-process cache keyed by URL and locale, and by
reader unless the group is declared `publicCache({ shared: true })`. Every
public group is shared except `cards`, whose list counts the reader's own
copies: a route that reads the session belongs in an unshared group, or one
reader's answer is served to everyone. Nobody should wait for a cold answer, so
`cache_refresher_service` computes them behind the readers' backs: past 15 minutes an
answer is served and asked again; when a job ends (`job_events_service`, which hears
`BaseJob`'s events) or the job listener reconnects the kept answers are served for up to
ten more minutes while they are redone; after a start the usual pages of `FRONTEND_URL`
are opened in both languages. A committed write from a signed-in request empties the
cache (`transaction_middleware`), except in the groups that only touch the reader's own
things (`READERS_OWN`: collection, wishlist, saved lists, account): **a new group of that
kind goes in that list**, or every save makes the next visitor wait. Anything else that
changes public data - an ace command, a seeder, a fix in psql - shows up only after 15
minutes, unless it calls `responseCache.clear()`. The cache is off under tests (`app.inTest`);
`tests/functional/response_cache.spec.ts` turns it on for itself. An
`x-response-cache: hit|miss` header says which path answered.

**Auth** is access-token based, but the browser never handles a bearer header:
`cookie_auth_middleware` promotes an `access_token` cookie into an
`Authorization` header before the auth guard runs. Gate routes with
`middleware.auth()` and `middleware.permission({ permissions: [...] })`, always
using the `PERMISSION_SLUGS` constants — `app/constants/permissions.ts` and
`database/seeders/role_permission_seeder.ts` are the source of truth for which
permissions exist.

No route uses a session, so its middleware is not in the kernel: it left a cookie the privacy page
did not know about. The protections `shield` puts on the API's answers are repeated on the pages by
`handleProtections` in `frontend/src/hooks.server.ts`. A link sent by mail does one thing only:
`PasswordResetManager.verify` asks for the types it may be. **No form says whether an address has an
account**: signup, recovery and the new confirmation link answer everybody alike, and what is true
goes by mail. An address already here gets a link that asks for a new password (`sendWayBackIn`),
never one that confirms a password somebody else may have typed.

## Background jobs and live progress

Jobs extend `BaseJob` (not `Job`) and implement `perform()`, never `execute()` —
`BaseJob.execute` records every run in `job_runs` (status, attempt, payload,
timing, error) and publishes progress. `node ace make:job` scaffolds the wrong
base class; fix it by hand.

Ace loads every command before the application starts, and `schedules:sync` brings every
job with it. Nothing a job or a command imports may call vine's `exists` or `unique` at the
top of a file: those rules arrive with the database, and one of them there stops
`release:sync` at the start of the container, so the new version never comes up. It stopped
the first deploy of 2.2.0; `tests/functional/ace_commands.spec.ts` watches for it.

Progress travels: `this.report(...)` → `pg_notify('job_events', …)` →
a dedicated `pg.Client` LISTEN in `job_events_service.startListener()` (booted
from `start/scheduler.ts`) → `transmit.broadcast('jobs/<userId>')` → SSE →
`frontend/src/lib/jobs.svelte.ts`, which renders each job as a live-updating
toast. The pg_notify hop exists so the worker process can push events through
the web process.

A job is only dispatchable from the UI if it is listed in
`app/jobs/registry.ts`: `JOB_DEFINITIONS` declares its key, label and form
`fields`, and the generic jobs UI renders that form. Adding a job means adding a
registry entry, not a new page.

## Usage and errors

The site watches itself, with no outside service. The browser sends page views and the
features used (`frontend/src/lib/usage.ts`) and its uncaught errors; the server-side
render and the API report theirs (`hooks.server.ts`, `app/exceptions/handler.ts`), and
`slow_request_middleware` keeps the answers a reader had to wait for. They land in
`usage_events` and `error_reports`, the admin page `/usage` (`usage.view`) reads them,
and `SendSiteReport` posts new errors to `DISCORD_ADMIN_WEBHOOK_URL` every morning and
the week's visits on Mondays; a quiet morning posts nothing.

- **No cookie and no identifier.** A visitor is a hash of the day, so nothing links one
  day to the next; do not add anything that would. Do Not Track is honoured.
- **An address that carries a token is a key, not a page**: every path written down goes
  through `recordablePath`, on both sides.
- **Recording never costs anybody their page**: it runs on its own connection, outside
  the request's transaction, and swallows its own failures.
- An error is one row per fingerprint with a count. Resolving it hides it, and it comes
  back by itself if it happens again.

## What readers do together

The site is free and meant to carry a community, so what needs an account is only what has
to be remembered about somebody. An action that needs one (follow, "that's me", a vote)
stays visible to everybody and opens `AccountPopover` when nobody is signed in.

- **Feedback** (`/feedback`, `FeedbackManager`): anybody writes, no account. A message is
  never public: whoever holds `feedback.manage` publishes an item by giving it a title, and
  `published()` returns the title and the state only. Keep it that way, the text holds names
  and addresses. The page somebody came from is read with `afterNavigate`, not from a query
  parameter, so it never ends up in a shared link.
- **Following** (`follows`, `FollowingManager`, `/following`, "Per te" on the home): decks,
  players, and the player the reader says they are. All of it is private: no public answer
  may say who follows whom, or that an account is a certain player.
- **The Monday mail** (`SendWeeklyDigest`, `WeeklyDigestManager`): only to who asked
  (`weekly_mail_locale` is both the consent and the language). A user is marked as written
  to before the mail leaves and unmarked if it does not, so a retry never writes twice. Its
  way out works signed out, with a token, and by POST: mail scanners open every link they
  find, and a GET would unsubscribe people by itself.
- **Loans** (`LoanManager`, `loan_people.ts`): a borrower is an address, a name, or
  `sameAsLoan`, the one of an earlier loan. **Nothing may tell a lender whether an address has an
  account**: the answer is the same, `borrowerOf` gives no id beside an address, and a filter by
  account id skips those loans. There is no list of members and there must not be one again: it let
  anybody read everybody's name. Nobody's address, whole or in part, stands in for a missing name.
  `borrower_id` only says whose page shows the loan; the borrower can take it off (`disown`) and the
  lender is not told.
- **Organizer season** (`OrganizerManager.season`): points as the tournaments give them,
  three a match won and one a draw. A bye gives points and stays out of the record.
- **A list in an address** (`app/constants/list_code.ts`, `/lists/import?list=`): the list
  itself, packed; nothing is stored, so it cannot be withdrawn. `/lists/shared/<token>` is
  the one that can.
- **Discord commands** (`DiscordBotManager`, `POST /discord/interactions`): Discord calls
  us, there is no process holding a connection. Every request is checked against
  `DISCORD_PUBLIC_KEY` over its raw body, and without that key the route is a 404. It wants
  an answer within three seconds, so a command is acknowledged and filled in afterwards.
  After changing `DISCORD_COMMANDS`, run `node ace discord:register`.

- **Missions** (`/missions`, `app/constants/missions.ts`): one feature the reader has not used,
  proposed now and then in a corner. The rules are pure functions over `Habits`, tested in
  `tests/unit/missions.spec.ts`; `missions.svelte.ts` keeps the habits in `localStorage` and
  **they are never sent**, because the server links nobody's days together. What counts as used is
  heard from `track()` through `whenUsed`, or said with `missionsState.used(...)` where the thing
  is done. A new mission is an entry in `MISSIONS`, its words in `$lib/missions.ts` (the buttons
  are named with their own messages, so they never drift) and, if it can be seen being done, its
  `doneBy`. A feature worth teaching belongs there, not in a tour. Whoever holds `usage.view`
  can try them all in a row from `/missions` (`toTry`): it keeps no answer and is not counted.

- **The Instagram page** (`/social`, `SocialManager`): three posts a day (`FEED_SLOTS`), weekends
  included, and stories, both rows of `social_posts`, told apart by `place`.
  `app/managers/social/` writes them down as slides of plain figures: `composer.ts` picks the
  subject (`SOCIAL_WEEK` in `app/constants/social.ts`, the next one tried when the first has
  nothing to say), the other files write it, each named after what it looks at (events, one
  winner's tale, the meta, cards, odds, people, the year, stories), and `sources.ts` asks the
  managers the pages use, up to the day of the post. `frontend/src/lib/server/social/` draws them,
  at `/social/<key>/<n>.jpg`, which Instagram fetches. So a picture never changes: *write it
  again* gives the post a new key. **A new subject** is an entry in `FEED_KINDS` or
  `CURIOSITY_KINDS`, the method that writes it and its label in `frontend/src/lib/social.ts`.
  - Everything is composed in English whatever the reader's language (`inEnglish`), and read up
    to the day of the post: `scopeOn` takes the set played *that day*, not the newest one.
  - The admin page shows one day at a time, posts and stories together. Writing a day adds what
    is missing and leaves the rest alone; only *write it again* on a post starts over. The hours
    of a day share no subject in `SOCIAL_WEEK`, fallbacks included.
  - A country is told by the deck it **surely plays more than the others do** (`decksByCountry`):
    its favourite is everybody's favourite. A card marked in a list is one that at most
    `HARDLY_PLAYED` percent of the other lists of that deck play, from `LISTS_TO_COMPARE` up.
    The sideboard stays on the winners' stories, by the owner's decision.
  - **What everybody knows is not worth a post**, by the owner's decision: look for the leader
    nobody plays, the way somebody won, who beat the champion. A leader is rare by itself, not by
    archetype (`unlikelyTopEights`: a usual leader on an odd base surprises nobody), and only once
    the set has `LISTS_OF_A_FIELD` lists. `journey` goes match by match, one week in two and only
    when the road holds a tale (`TALES`), a big event always.
  - Midday and evening follow the tournaments; the afternoon and the weekend are for what does not
    need last weekend's results. What barely moves rests a month after it was told
    (`ONCE_A_MONTH` in the composer), the state of the meta a week. `YEAR_CHAPTERS` take midday
    from 28 to 31 December.
  - Two players are told as rivals only while neither is ahead, and nobody is ever told for losing:
    the names are real people's.
  - A big event reshapes its own week: `preview` and `room` come first in `SOCIAL_WEEK` and say
    nothing the rest of the year. It is announced by its tier (`BIG_TIER`) and, once played, told by
    its players (`BIG_ROOM`), because the listing never says how many will come.
    Premier only: big Limited events never publish their decklists, so there is nothing to tell.
  - Decks go by the site's relevance; `movers` compares weekends.
  - **Two posts side by side never look alike** (`social/covers.ts`): the same leader on the cover
    within two days, the same kind within four, or two covers in a row made the same way send the
    hour to its next subject, then to `ANY_DAY`. What won is news and exempt. Sentences that come
    back take turns (`inTurn`). The first weeks had Mace Windu in front four times in three days.
  - Posts carry `alt_text` (`alt_text.ts`, a thousand characters); the API takes none for stories.
  - `FillSocialPage` puts out up to seven days that are over, for a page that has just been
    opened. Highlights cannot be made through the API: `weekend` stories open each weekend's
    champions so that whoever runs the page has a cover for theirs.
  - Champions get a story each, any format; curiosities take the kind left alone the longest.
    Instagram takes fifty publications a day, stories included, so `STORIES_A_DAY` stops short
    of it, and a story older than yesterday stays home.
  - The same posts and stories go out on Discord, by the same jobs (`tellDiscord`), in the channel
    whose webhook is pasted on the admin page and kept encrypted in `social_channels`: not an
    environment variable, so a deploy does not wait for it. `discord_at` is apart from `state`,
    which is Instagram's, because the owner publishes there by hand. `feedMessage` cuts the caption
    at `LINK_IN_BIO` and hides the answer of the quiz, whose pictures Discord shows all at once.
  - It takes only JPEG between 4:5 and 1.91:1 for a post, 9:16 for a story, captions within
    2200 characters, and neither links nor stickers on a story. It writes over the top and the
    bottom of one: keep between `STORY_TOP` and `STORY_BOTTOM`.
  - Satori misreads percentages in `clip-path`: use `corners()`. **When a set comes out, add
    its leaders' faces** to `faces.ts`: a leader who is not there is cut where an algorithm
    looks, which in a narrow bar is often a shoulder.
  - The token lives encrypted in `social_accounts` and is renewed by the job; a run that fails
    after Instagram took the post asks before trying again, through `container_id`.
- **A player's year** (`/2026`, `/players/<id>/2026`, `PlayerYearManager`): only what went well, so no
  losses and no matches played, from which they would be read. The picture is drawn at
  `/players/<id>/2026.jpg` (`$lib/server/player-year.ts`, with the Instagram page's helpers); `?wide` is
  the one chat windows show. Every picture goes through `keptPicture`, one at a time. `yearToTell` says
  when the ways in are shown: mid December to the end of January.
- **The privacy page says what the code does** (`/privacy`): whoever changes what is stored about
  people, or for how long, changes the page and its `UPDATED`. Who asks not to appear is hidden with
  `node ace players:hide <id>` (`hidden_players.ts`), and the import knows them by a keyed fingerprint:
  anything new that writes players by name has to ask `hiddenAmong` first.
- **A player who changes name stays one row** (`FollowPlayerNames`, `player_names.ts`): an import knows
  people by name, so a new one is a stranger until the job has asked melee. Melee writes the new name
  on old tournaments too, so reading one again pairs it with ours, by the same decklist or the same
  rank and record (`player_renames.ts`; 80 of 80 on twelve tournaments, never two answers). Unless the
  decklist is the same and the name is new here, everything both did must also be in that account's own
  list of results. Two at one tournament are never one. `joinPlayers` keeps the older row, so shared
  addresses hold, and leaves in `player_joins` what `players:split` needs; `survivorOf` turns an old id
  into the current one. **No former name is ever shown or returned.** Imports and joins take
  `lockPlayers` before writing anything. `tournaments.names_read_at` and `players.checked_at` are where
  the job has got to; what failed (`names_failed_at`, `check_failed_at`) goes behind everything else on
  the nights after, too. Compare tournaments by melee's number, never by address: some were copied with
  `www.` or a `#`.
- **A decklist has one order** everywhere, `app/constants/deck_groups.ts`: ground units, space
  units, events, upgrades, each by cost and then name.

Mails to a reader are written in both languages and build their links with
`site_url.ts`. The job stream (SSE) is opened only for `jobs.view`: one connection for every
signed-in reader bought nothing but refused requests.

## The domain pipeline

`ImportMeleeTournaments` drives the tournament side; `ImportSwuCards` fills the
`cards` catalog from the publisher's feed, which everything else resolves names against.

1. `ScraperManager.getTournamentsByDate` — paginate swu-competitivehub's
   DataTable for a day's tournament URLs.
2. `scrapeTournamentPages` — tournament metadata; `format` is derived from the
   event-level suffix (`Limited` / `Eternal` / else `Premier`).
3. `saveMeleePageContent` — per melee.gg event: standings → pairings per round →
   each unique decklist. Heavily locator/timeout driven Playwright code.
4. `TournamentManager.import` — merges standings and pairings into one entry
   per player, resolves leader/base/decklist names against the catalog in a
   single lookup per event, and persists one tournament per `db.transaction()`
   (so one bad event doesn't lose the batch), `updateOrCreate` keyed on
   `meleeLink`, deleting and rebuilding its rounds.

Payload accepts `date`, or `dateFrom`/`dateTo` (capped at 90 days), plus
`targetMeleeLinks` to re-run only specific events — the job's own result
includes a `retryLinks` string built for exactly that.

Three data-model facts that decide whether a query is correct:

- **`entries` is the centre of the schema.** One row per player per tournament,
  carrying the rank, the leader and base (raw scraped name plus a nullable FK to
  the resolved `cards` row), and the decklist URL. `deck_cards` hang off an
  entry; a match points at two entries. Nothing about a player's deck is stored
  anywhere else, so there is nothing to keep in sync.
- **Every match is stored twice**, once from each side, with `original: true` on
  the canonical row. Use `where('original', true)` when you want one row per
  real match (display, counting entries); read all rows when you want per-deck
  perspective stats (`MetaManager` does, deliberately). `entry_id` is null on a
  bye.
- **The archetype is derived, never stored.** A base card that is `Common` is a
  generic aspect base, so its archetype is its aspect (`Capital City` →
  `Vigilance`); anything rarer names the archetype itself (`Security Complex`).
  LOF and LAW commons take a ` Force` / ` Splash` suffix. The rule lives once,
  in `app/constants/star_wars.ts`, as `baseArchetype()` for TypeScript and
  `baseArchetypeSql()` / `leaderLabelSql()` / `aspectSql()` for the queries that
  group by it — do not re-spell it inline. When a name matches no printing the
  expressions fall back to the raw scraped name, so an unresolved deck still
  counts; `MetaManager` drops only entries that are `Unknown`/`Unknown`.

**Every win rate is about games, and a draw moves none of them**: won over won and lost,
`winRate` / `winPercentageOf` in `app/constants/rates.ts`, never re-spelt. A 1-1 is one won and
one lost; a draw agreed before playing says nothing, and melee writes it as 0-0-3. So **a match
counts in a statistic only if a game was won** (`playedSql` in `app/constants/matches.ts`, byes out
as well): in the rates, in the number of matches beside them and in every threshold on it. It stays in
a player's record and in the points (`recordSql`). In Italian the words are *match* and *game*, as on
melee, never *partita*, which reads as either. Whatever weighs a rate by its evidence
passes games through `evidenceOf`, because the games of one match resemble each other. What a
tournament gave somebody is a **record in matches** (`recordSql`, a bye being a win there), since
matches give the points; a rate over matches exists only where a reader asks for it
(`matchWinPercentage`) or where the question is about rounds (`matchRateFor`). It was chosen by
backtest: games foresee players better and decks as well.

**A tournament is read against its own moment**, not the reader's filters: `TournamentMetaManager`
weighs the other events of that set and format up to the Sunday of its week, and `beyondChance`
(`app/constants/chance.ts`) lets through only the decks and cards that chance would give less than
once in a hundred. A list of gaps with no threshold told twelve players that one Mace Windu was
"less than the field".

`MetaManager.getDeckScores` ranks archetypes by `metaRelevance`: recent share ×
smoothed win rate, normalised so the column sums to 100. It answers "what will I
face"; "what wins" is a sort by `metaWinPercentage`. The recent share
(`recentPercentage`) halves a list's weight for each week behind the newest one in
scope (`KEPT_EACH_WEEK`): over a whole set, a deck dropped after two weeks still led
the standings. The rate was picked by asking seven past sets to foresee the week
after; extrapolating the trend added nothing. **Relevance is the figure for how much a deck
counts, everywhere**, by the owner's decision: every order, weight, column and comparison.
`metaPercentage`, the plain share of the scope, stays only where the question is how many people
brought it: one week's report (page, Discord, mail), the trend, what a room was made of, the
explorer's share, and the *Meta %* column the standings keep switched off. `movement` is the
arrow, drawn only past chance. Do not fold share and strength into one score: share × (meta win
rate − 50) shipped in 1.23.0 and was withdrawn in 1.24.0, because a popular deck
at 49% sank to the bottom and nobody could say what the order meant. Win rate is
Bayesian-smoothed toward 50% with a prior sized from the spread of the field
(`shrinkage`, whose readable rows are chosen by matches: a 2-0 is fewer games than a 2-1, and a bar
in games dropped the clear results of a young set), so a 3-game deck can't top the table — both `rawWinPercentage`
and smoothed `winPercentage` are returned. `metaWinPercentage` is the win rate
against the field weighted by relevance: each matchup's departure from its
deck's record is shrunk toward zero and added to the smoothed rate, and an
opponent never met counts at that rate (`matchupModel` + `weighMatchups`;
`rawMetaWinPercentage` is the unshrunk weighted mean over opponents met). It
costs one extra player × opponent query per call. There is no hand-weighted
score any more.

The cut rate ("Taglio") is read against each event's real first cut, not a top
8 for all: `firstCut()` in `app/constants/bracket.ts` takes day 2 (the first
round that halves the room) or the top cut (the bracket, found by shape), the
import stores it as `tournaments.cut_size`, and a deck's rate
(`conversionPercentage`) is shrunk toward its own expected rate, the sum of
`cut_size / players` over its entries. What every page shows and sorts by is
`conversionLift`, the shrunk rate over the expected one, written `1.50×`: until
1.28.1 the column showed the rate and sorted by the lift, and read as unsorted.
`AT_CUT`, `MADE_CUT` and `CUT_ODDS` in `meta_manager.ts` are the one spelling of
it; player stats reuse them. Pilot palmarès are the exception and stay top 8s
and titles from 16 players up.

`/meta/prepare` reuses that model with a field the reader chooses:
`FieldManager` (`app/managers/field_manager.ts`) takes the scope's matchups and
rates from `MetaManager.scoreDecks` and swaps the weights for the ones
`resolveField` builds from the `field` parameter (named decks as percentages of
the field, the rest filling what is left by relevance). Keep the two on the same
`weighMatchups` call, or "vs field" and "meta win %" stop agreeing when the field
is the scope's own. `fieldCountry` reads the relevance those weights start
from off one country's events (`countryScope`: the same filters, the country
swapped) and nothing else: matchups, rates and the candidate list stay the whole
scope's, because a country's own matches are too few to rate a matchup on and a
deck nobody brings there may be the one to bring.

The Karabast report at the bottom of the same page (`POST /meta/practice`,
`PracticeManager`) reads a deck's opponent-stats export, parsed by
`app/constants/karabast.ts`, against `readField` - the one reading of the field
the page's three calls share. Karabast has no API for other sites (its deck
stats sit behind the user's session cookie) and keeps only per-opponent totals,
so the uploaded CSV is the whole interface and nothing is stored. Each game is
measured against an average deck's chance against that opponent - one minus the
opponent's smoothed rate, which is about games like the file's own - because
Karabast pairs whoever is online, not the field.

### The explorer

`/explore` (`GET /explore`, `ExploreManager`) is the page for questions no other page
asks: any two of the `EXPLORE_DIMENSIONS` in `app/constants/explore.ts` against any
measure (`card` only on the rows: a list holds dozens). A dimension is a SQL expression
in the manager plus the joins it needs; a new one is an entry there, never a second
endpoint. Three rules keep it agreeing with
the rest of the site: archetypes come from `baseArchetypeSql()`/`leaderLabelSql()`, a
list whose only round was a bye is counted as the standings count it (`PLAYED`), and
rates go through the same `shrinkage` - rows toward the field, a cell toward **its own
row**, or every strong deck's thin weeks would be dragged down to fifty.

### Deck tools

The suggested list on an archetype page is `suggestDeck()` in
`app/managers/deck_suggestion.ts`, a pure function over `getDeckCards`' report
(pillars at 80% inclusion first, then the best shrunk edge over the lists
without the card); `evaluateCards()` there is the per-card reading the import
page reuses, so both pages agree. That edge is moved toward the decks that matter by
`shiftTowardField` (`card_matchups.ts`): opponent by opponent, by relevance, more where the
archetype loses on the recorded rate. It is trusted very little on purpose
(`REAL_DIFFERENCE`): backtested on seven sets, a stronger pull fills the lists with luck and
does worse against the very decks it aims at. A pasted list is parsed by
`app/constants/decklist.ts` (swudb JSON, sectioned text, bare lines) and read by
`DeckImportManager`, whose answer carries the verdict of `DeckVerdictManager`: the
archetype's rate against the field with its interval, the pillars held, the published
lists sharing nine cards in ten with it, and as many cards in as out. The sentence on top
follows the interval, not the figure, and says so when nothing is worth changing.
`CollectionManager.coverage` holds any list against the
reader's collection, loans included. swudb ids are `SET_NNN`, from the resolved
card's own set and number. The main deck size is not always 50: `mainDeckSize()`
in `app/constants/star_wars.ts` reads "minimum deck size is increased/decreased
by N" off the base's text (Data Vault 60, Thermal Oscillator 45), and both the
suggestion and the import's `main_short` check use it.

The catalog and the news read the official site's API, `back.starwarsunlimited.com/api`
(`official_api.ts` for the requests, `official_catalog.ts` for the cards, `ArticleManager`
for the news). It replaced the old Strapi feed in December 2026, without notice, and four
things about it cost time: it answers slowly when asked much at once, so nothing runs two
imports together; it gives zero for a cost or a power a card does not have, and at times
an empty aspect list, so an empty answer never overwrites what the catalog knows
(`statsOf`, `listsOf`); a printing is matched by `legacyUid`, and by its own id only when
it is newer than the move; most leaders and bases are stored lying on their side, which
is what the `#turned` mark on a picture's address says, and `/art` turns them. The
website itself refuses automated browsers: the API does not, so do not go through pages.

**Prices come from two markets and are never mixed**: TCGplayer (American, through tcgcsv,
`PriceManager`) and Cardmarket (European, `CardmarketManager`). Every answer carries both side by
side, each in its own currency (`Prices` in `app/constants/prices.ts`), and the browser shows the
one its reader chose and converts it (`frontend/src/lib/prices.svelte.ts`: `priceText`, never
`money()` on a price). So the choice needs no parameter and no second cache entry. It lives in the
`prices` cookie; `app/constants/price_choice.ts` says what a first visit gets: Cardmarket in Europe
and where nothing is known, TCGplayer elsewhere. The Instagram and Discord posts are the
same for everybody, so they take one market, `POSTS_MARKET`: Cardmarket, in euro, by the owner's
decision.

Cardmarket's API takes no new applications: what is read is the two files it publishes for every
user once a day. They hold **today only**, so a day nobody imports is lost, and they carry neither
collector number nor printing: `cardmarket_pairing.ts` recognises an expansion by the names in it
and a printing by its finish and the order of the products, and leaves without a price whatever it
cannot tell. The price is the seven-day average, because the trend is at times two cents for a card
that sells at six euros. Its website refuses automated readers: do not go through the pages.

The catalog holds a set months before it is played, so **the current set is never the
last one of the catalog**: ask the tournaments (`currentSet()` in
`track_melee_tournament.ts`). A new expansion goes at the end of `SET_IN_ORDER`.

A promo set the feed
has not published yet can be listed in `SWUDB_ONLY_SETS` (`app/constants/cards.ts`):
the import then reads it from swudb.com's JSON and attaches each printing to the
card it reprints, by name and subtitle, under a `swudb-<set>-<number>` uid. The
2026 gift box (`G26`) is the first. The day the feed publishes such a set,
`retireSwudbPrintings` moves collections, loans and wishes onto the official
printing with the same set and number and deletes the swudb row, so the entry in
`SWUDB_ONLY_SETS` can stay until someone tidies it.

Format periods are cut by every row of `format_changes`, and a `release` row is
the one that names a set instead of a card: an expansion that joins the pool
without starting a set of its own on the tournament listings (Icons 2027 Edition,
mid-Homeworlds). The period filter also offers "from this change to the end of
the set" for every cut but the first and last (`cumulativePeriodsFor`).

The wishlist is two things. **Goals** (`wishlist_goals`, `WishlistGoalManager`)
are rules - set or every expansion, copies, and what counts (`WISH_COUNTINGS` in
`app/constants/wishlist.ts`) - answered against the collection on every read,
never copied into rows: do not add a bulk "add these cards" path back, it is
what filled lists with cards people already had. **Single wishes**
(`wishlist_items`) store the total wanted and the list returns only the ones
still short.

## Frontend

SvelteKit / Svelte 5 runes (`compilerOptions.runes: true` for all non-vendor
files), Tailwind v4, Paraglide i18n (`m.some_key()` from
`$lib/paraglide/messages` — never hardcode UI strings).

The API client is **fully typed off the backend**, no hand-written types or
fetch calls: `$lib/services/client.ts` builds a Tuyau client from
`$api-registry`, and pages call `api.request('meta.meta.deck_scores', {}).safe()`
which returns a `[result, error]` tuple. Route keys come from the route group
`.as()` names in `start/routes.ts`. `$shared` aliases `backend/app/constants`, so
domain unions and maps (`BaseArchetype`, `BASE_COLOR_MAP`) are imported straight
from the backend rather than duplicated.

Reactive state lives in `.svelte.ts` files exporting a singleton built by a
`createXState()` factory with `$state` + getters (`auth.svelte.ts`,
`toast.svelte.ts`, `theme.svelte.ts`); form state sits next to its component as
`<name>-form.svelte.ts`. Shared UI is in `$lib/components/common`.

What every data page is made of, so that a new one looks like the others:

- `PageTitle` with a `help` prop: explanations live behind the question mark beside the
  title, not in paragraphs above the numbers.
- `FilterBar`, sticky, with the scope's sample size in its `aside` (`CoverageNote`).
  It publishes its height as `--page-bar` and sits under `--app-top-inset`, which is
  what a sticky table header must offset by. `inline` is for two scopes side by side
  (`/meta/compare`) and publishes nothing.
- `Select`, `Segmented` and `Popover` for the choices above a table; no tab strips.
- A deck has two colours, each with one mark everywhere: **the bar under the face, a length and
  a line are the leader's, the dot is the base's** (`$lib/leader-colours.ts`, `LeaderFace`; on the
  server's pictures `social/decks.ts`). While both wore the base's, a week of blue bases painted
  every deck blue. The API says the base's only (`aspect`); the leaders' come with the card index
  through the root layout, so a new answer needs nothing. A face without the base's name beside it
  takes `baseDot`, or two decks of one leader look the same.
- `DeckName` for an archetype anywhere: the leader's face over their bar, the name,
  the base. Sections are an `h2` and one bordered list; no cards inside cards.
- `$lib/figures.ts` for every number: `percent`, `signed`, `decimal`, `money`, next to
  `formatCount`. Never `toFixed` in a page: it writes a point, which groups thousands in
  Italian.
- The colour of a rate comes from its interval (`$lib/bands.ts`) or from the shrunk
  expectation (`$lib/heat.ts`), never from the raw percentage alone. Matchups open on the
  **recorded** rate, by the owner's decision: the expected one makes a 3-7 look even, and
  who prepares must see what to train. Their colour follows the figure shown and fades
  with the number of games (`recordedHeatStyle`).
- The nav, the phone menu and the footer all read `navGroups()`; the sitemap's
  `STATIC_PATHS` is the one other place a new public page is written.

Card art goes through `$lib/art.ts` and the `/art` route, which resizes it; a picture
shown at its own size takes `cardPicture(url)`, never the raw address, because it may be
stored on its side. The old CDN's Italian card strips only answer with the double slash
their paths carry: do not normalise it away. The trend report lists only the weeks a deck was played;
`seriesOf` in `$lib/trend.ts` puts the gaps back.

Relation pickers always use the type-to-search `Autocomplete` component
(`$lib/components/common/Autocomplete.svelte`), fetching options from the API
as the user types — never a native `<select>` that loads all rows up front,
even when the field is single-select. Use `Autocomplete`'s single mode rather
than reaching for `<select>`.

Auth is guarded server-side in `routes/(app)/+layout.server.ts`, which forwards
the raw Cookie header to the backend's `/account/profile` — a real SSR guard, so
protected pages never render unauthenticated. Vite proxies `/api` and
`/__transmit` to `PUBLIC_API_URL` in dev.

### Responsive is a requirement, not a pass at the end

Every page must work at 390px wide. Not "degrade acceptably" — work. The app
is a data tool people open on a phone at an event, between rounds.

What that means concretely, because these are the ways it actually breaks:

- **The page never scrolls sideways.** `body` is `overflow-x: clip` so a stray
  wide child cannot leave dead space, but that hides the bug rather than
  fixing it. Wide content — tables, the matchup matrix, tab strips — scrolls
  inside its own `overflow-x-auto` container.
- **Tables get a horizontal scroll container, not smaller text.** Shrinking
  type to fit a phone makes a data table unreadable, which defeats the point
  of having it.
- **Multi-column grids collapse.** Default to one column and add
  `sm:`/`lg:` breakpoints upward, rather than starting at three columns and
  hoping.
- **Fixed widths are suspect.** `w-72` on a filter control overflows a 390px
  viewport once there is any padding around it; prefer `w-full` with a
  `max-w-*`.
- **Check it, don't assume it.** Drive the page at 390px and assert
  `document.documentElement.scrollWidth <= window.innerWidth`. That single
  check catches most of it.

### Icons: SVG only, never emoji

Every glyph in the UI is an SVG icon. **No emoji anywhere** — not in
components, not in the Paraglide catalogs (`frontend/messages/*.json`), not in
backend strings that reach the browser, and not as a typographic stand-in
(`&times;` for a close button, `▾`/`▸` for a disclosure arrow). An emoji is a
font-dependent character that renders differently per platform, cannot inherit
`currentColor`, and is unstyleable; an icon is none of those things.

The faces are Barlow for text and Barlow Semi Condensed (`font-display`) for headings.
`--font-sans` deliberately omits the emoji font families, so an emoji that
slips in has no font to render with, and `frontend/eslint.config.js` fails the
build on emoji in source literals. Both are enforcement, not decoration — do
not "fix" a lint failure by adding the fallback back.

Color follows the same discipline — what a color means is fixed:

| Signal | Encoding |
|---|---|
| Deck archetype identity | saturated `--aspect-*` token (SWU aspect hue) |
| Magnitude (win rate, meta share) | scale or bar over success↔destructive / primary |
| State (job status, errors) | the semantic tokens (`success`/`warning`/`destructive`) |
| Category (tournament format, actions) | icon + outline variant, never a filled hue |

Blue/green/red/yellow belong to the four SWU aspects. `--primary` is teal
precisely so no chrome element can be misread as an archetype — do not
introduce a blue accent. Aspect classes come from `$lib/aspects.ts`, which
derives them from the backend's `BASE_COLOR_MAP`; never hardcode a Tailwind
palette color (`bg-blue-500`) for domain data.

## Reaching the production database

Postgres publishes 5432 in host mode, so the port exists only on the node its
volume pins it to - `infrastructure2`, `10.0.1.2`. The Hetzner firewall is a
cloud-level allow-list on the public interface with no rule for 5432, and it does
not filter the private network, so the port answers over the VPN and nowhere
else. A client connects straight to `10.0.1.2:5432` with the VPN up: no SSH
tunnel, no bastion.

Reaching `10.0.1.2` at all depends on the `vpn_nat` role in the ansible
repository. WireGuard runs on `infrastructure1` only, and without the masquerade
that role installs, a peer's packets arrive on the second node with a source
address it cannot answer.

## The database's copies

`db-backup` in the app stack (`infra/app/backup/`: its image and the one script) copies the
database after four in the morning UTC, once the imports are over, to `/mnt/internals/backups` on
`infrastructure1`, the node the database is not on. It is `pg_dump` handed to **restic**, which
keeps every copy whole and stores only the blocks that changed: 14 days, 8 weeks and 6 months of
them. The privacy page promises the six months.

A copy that went well leaves a row in `database_backups`. The script asks that table whether
today's is done, and `SendSiteReport` says so in the admin channel when the last one is older than
a day. The image carries the `pg_dump` of the server's own version: whoever moves `postgres` in the
stack moves the `Dockerfile` with it.

The repository has no password, on purpose (the script says why), so every command takes
`--insecure-no-password`. From `infrastructure1`, inside the running container:

```bash
box=$(docker ps -qf name=metanalysis-app_db-backup)
docker exec "$box" restic -r /backups/metanalysis/restic --insecure-no-password snapshots
# into an empty database made for it, never over the live one:
docker exec "$box" sh -c '
  export PGPASSWORD=$(cat /run/secrets/db_password)
  createdb -h postgres -U metanalysis restored
  restic -r /backups/metanalysis/restic --insecure-no-password dump latest /database.dump |
    pg_restore --exit-on-error -h postgres -U metanalysis -d restored'
```

Restoring brings back who asked to disappear since then: `players:hide` them again. Both disks are
in the same Hetzner account, so nothing here survives losing that.

## CI/CD

`orchestrator.yml` runs on push to `master`: `changes.yml` (path filters) gates
`backend-ci` / `frontend-ci` / `backup-ci` (build + push images to GHCR), then
`deploy-stack.yml` deploys `infra/app/` as the `metanalysis-app` stack if backend,
frontend, or infra changed. CI builds but does not run tests or lint — run
`pnpm check` and `pnpm test` locally.

## Comments

Comment the *why*, never the *what*. A comment earns its place only when the
code cannot state the reason itself: a non-obvious constraint, a bug it exists
to prevent, an ordering that looks arbitrary but is not. The three in this repo
that pull their weight are the model — melee's `locale: 'en-US'` (an Italian
machine silently records every match as a draw), the `?? 'Unknown'` note in
`upsertDecks` (why `??` is the wrong operator there), and the type-collision
note on `artIndex` (why a name alone picks the wrong art).

Do not write a header block that restates the signature — no "Imports a set of
cards", no `@param`/`@returns` for types TypeScript already declares, no
section banners. If a comment would only paraphrase the line under it, delete
the comment and, if the line is unclear, rename something instead.

## The user guide is part of the change

`docs/guida-utente.md` is the manual handed to the people who read this data —
it is written for them, in Italian, and it is the source the shared web version
is published from. It is not a snapshot of how the app looked once.

Any change that a reader would notice updates it in the same commit: a column
added or removed, a filter that stops accepting several values, a threshold
that stops being fixed, a page that changes what it answers, a formula whose
meaning moves. The test is not "did I touch the UI" but "does the guide still
describe what someone will see".

Two rules for writing in it: no numbers that the code derives from the data —
say what the rule is, not what it evaluated to on one dataset — and explain
every figure against the baseline it is read on, because the mistakes readers
actually make are reading a 5% conversion rate as bad and a 52% win rate as
noise.

Nothing in `README.md` covers this; the guide is the only user-facing document.

## Releasing

`CHANGELOG.it.md` at the repository root is the version. Its topmost
`## [x.y.z] - YYYY-MM-DD` heading is what the app publishes;
`CHANGELOG.en.md` carries the same versions for readers on the English locale,
and a version the Italian file does not have is not a version. Nothing derives
the number — you write it, following semver.

What happens on its own from there: a push to `master` that touches a changelog
rebuilds the backend image (`changes.yml` lists them), the container entrypoint
runs `node ace release:sync`, and that upserts one `releases` row per version and
posts the new ones to Discord through `DISCORD_RELEASE_WEBHOOK_URL`. The frontend
shows a one-line notice the first time a browser sees a version it has not seen,
and lists them all at `/releases`.

`announced_at` means "this version's moment has passed", not "a message exists":
it is claimed before the post so three containers booting together post once, and
it stays claimed when there is no webhook. To post a version again, clear that
one row's `announced_at` and run `release:sync`.

The notes are written for the people who read the data, not for the people who
wrote the code — the same audience `docs/guida-utente.md` has. "Registrazione
pubblica" is an entry; "refactor user manager" is not.

## Working in this repo

Work directly on `master` — no feature branches, no pull requests.

Leave the change in the working tree and stop there: the repository's owner
reads the diff and commits it themselves. Do not commit, do not push, do not
tag. A push to `master` triggers the deploy in `orchestrator.yml`, so committing
on someone's behalf here is shipping to production on their behalf.

## The public copy

This repository stays private: the swarm's self-hosted runner and the OpenBao
deploy role are bound to it, and on a public repository any fork's pull request
could run code on the swarm manager. Its history also holds credentials that
have since been revoked.

What the world sees is a separate repository,
https://github.com/vincenzodisieno/swu-metanalysis, with Actions disabled. It is
built by `/home/lh/Documents/progetti/public-export/export.sh`: a fresh clone of
the local `master`, with the paths listed in the script removed from every
commit and private contributor addresses mapped by `mailmap`, then scanned with
gitleaks. The rewrite is deterministic, so each update is a fast-forward.

Keep it current. Whenever a release lands (a new heading in `CHANGELOG.it.md`),
or a session ends with commits worth showing that the public copy lacks, propose
the update to the owner:

```bash
cd /home/lh/Documents/progetti/public-export
./export.sh metanalysis
git -C out/metanalysis fetch -q public
git -C out/metanalysis log --oneline public/master..master   # what would go out
git -C out/metanalysis push public master
```

The export reads committed history only, so it runs after the owner commits, and
the push publishes, so it waits for the owner's go-ahead like any other push. A
file that must never go public is added to the script's path list before the
next export, not deleted from the public copy afterwards. If the push is ever
rejected as non-fast-forward, the export itself changed (a new path, a new
mailmap entry): find out why before forcing anything.
