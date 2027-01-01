# Changelog

What changes in every release, written for the people who use the site.

The Italian file is where the version comes from; this one carries the same
versions in the same shape, for readers on the English locale. A version present
in one file and missing from the other is published with the text it has.

## [2.10.0] - 2027-01-01

### Changed

- **Whoever changes name on melee stays the same player.** Until now a new name opened a new page, with
  their history split in two. Now events, statistics, *Follow* and *That's me* stay together under the
  name melee shows today, and old links lead to the right page. The events already in the archive are
  checked again little by little: over the next days some players will see their history grow. If two
  different people have ended up on one page, write to us: it can be undone.
- **Whoever asked not to appear stays hidden after a change of name too.**

## [2.9.0] - 2026-12-30

### Changed

- **The suggested list also looks at who a card wins against.** Between two cards that are nearly even,
  the one that does better against the most relevant decks comes first, and it counts for more still if
  your deck loses to them. The same goes for the changes proposed in *Check a list*. Many lists stay the
  same: games against a single deck are few, and we only trust what does not look like luck.

### Added

- **The Instagram page.** At the foot of every page, beside Discord, there is a link to
  **@starflashswu**: winners, lists and curiosities from the tournaments, every day.

### Fixed

- **The expected rate of a matchup says something again in a set that has just come out.** It was nearly
  the same for every opponent: a 19-37 read as a good matchup. Now it follows the results, as it already
  did in sets with more tournaments. *Meta win %* and *Prepare for an event*, which start from it,
  change too.

## [2.8.1] - 2026-12-29

### Fixed

- **A bye is no longer written as a draw.** In the rounds of a tournament, whoever had no opponent
  showed up with 0-0 and *Draw*: now they are marked as the winner, with no score. The 0-0 is gone from
  a deck's run as well. The figures were already right, what you read was wrong.

## [2.8.0] - 2026-12-29

### Changed

- **Relevance everywhere.** Every page now says how much a deck is played today, not how much it has
  been played since the set came out: matchups, comparisons, a deck's page, preparation, the Discord
  bot. *Meta %* is still among the columns of the standings, off to begin with.
- **Win rates are about games**, which say more than matches: a 2-0 and a 2-1 are not the same
  matchup. The results of a tournament stay in matches, because those are what gives the points.
  Figures will be a little different from yesterday's. The rate over matches is still there, where it
  helps.
- **A draw no longer lowers anybody's win rate.** A 1-1 counts as one game won and one lost, and the
  rule is the same on the whole site.
- **Intentional draws are out of the statistics.** When two players agree on one before they start,
  melee writes three drawn games: they used to drag the rates and to make matches that never began
  look played. They stay in the result of the tournament, where they give their point.
- **The *Meta* tab of a tournament compares it with what was played in those weeks**, and points out
  only the decks that chance cannot explain. In a room of twelve, a deck brought by one person could
  show up as *brought less* with a gap of zero.
- **To lend a card you write the other person's email**, or just a name. You used to pick from a list
  with the names of every member, which is gone. The site suggests whoever you have written before.
- **The Instagram and Discord posts repeat themselves less**: two next to each other never share the
  leader on the cover, the subject or the drawing.

### Added

- **If a loan is not yours, take it off your page** with *This is not my loan*.

### Fixed

- **The site no longer freezes when many people open it at the same moment.** With about thirty pages
  opened in the same instant it could stop answering everybody for a couple of minutes.
- **When the site cannot do what you ask, it now says why**, also where it used to just tell you to
  try again.
- A page opened right after an update no longer uses data saved from the version before.
- **Signing up no longer tells who already has an account.** The page always answers the same way, and
  if the address is already here the mail says so, with the way back in.
- The site left a cookie in your browser that did nothing and that the *Privacy* page did not mention:
  it is gone.

## [2.7.0] - 2026-12-28

### Added

- **Choose your currency, and whose prices you see.** Next to the language, and beside the prices
  themselves, there is a *Prices* control: sixteen currencies, and prices from **TCGplayer**, the
  American market, or **Cardmarket**, the European one. It holds for the whole site: cards, the cost
  of a list, your collection and your wishlist. A reader asked for it.
- **A card's page shows both markets**, and for Cardmarket the trend and the 30-day average too.

### Changed

- **In Europe prices now come from Cardmarket**, in your country's currency; everywhere else from
  TCGplayer. They used to be American for everybody, so a card that had only gone up in the United
  States looked expensive in Europe too. Cardmarket's chart starts today and fills in a day at a time.
- **The posts on Instagram and Discord give Cardmarket prices**, in euro.

## [2.6.3] - 2026-12-28

### Fixed

- **Check a list shows its buttons straight away on a phone.** The box you paste into filled the
  screen and hid both *Check it* and *Try a winner’s list*: it is shorter now, and you see them
  without scrolling.
- **When a list cannot be read, the page says so.** It used to ask you to try again, which was no
  help. The same goes for the Karabast file in *Prepare for an event*.

## [2.6.2] - 2026-12-28

### Changed

- **Every deck shows two colours, not one.** The bar under the face is now the leader's colour and the
  dot is still the base's: before, both were the base's, and with so many blue bases every deck looked
  the same. It holds everywhere, down to the bars of the standings, the lines over time, the meta map
  and the pictures to share. The idea came from a reader.

## [2.6.1] - 2026-12-28

### Fixed

- **Check a list tells you which pillars you are missing**, not just how many: under the figures you
  find the name of each card, how many of the archetype's lists run it and in how many copies, usually.
  A reader pointed it out: keep writing to us.

## [2.6.0] - 2026-12-28

### Added

- **Your 2026.** Look up your name and find the events, the wins, the deck and the best finish of your
  year, in a picture ready to share. No account needed, and only what went well is there. You get to
  it from the Overview, from every player's page or at `/2026`.
- **About**: what Starflash is, who makes it, where the data comes from and why it has that name.
- **Privacy**: what is kept, why and for how long. A player who would rather not appear can ask to have
  their name removed, and it stays removed in later events too. Both pages are linked at the bottom of
  every other one.

### Changed

- **Starflash has an address of its own: starflash.app.** The links you saved or shared keep working
  and take you there by themselves. You have to sign in once more, because to your browser it is a new
  site; your collection, your lists and everything else are where you left them.
- The list of players and the weekly report open much faster.

## [2.5.0] - 2026-12-27

### Changed

- **Relevance looks at what is being played now.** The lists of the latest week count in full, those
  of the week before by half, and so on. A deck everybody brought when the set came out and then
  dropped goes down, one that is growing goes up: the standings tell you what to prepare for at your
  next event. *Meta %* is still the share of the whole period, so you can compare the two.
- The home page, the meta map, *Prepare an event* and the opponents shown by *Check a list* follow
  the same rule.

### Added

- **An arrow beside the decks that are growing or fading**, only when the difference is too large to
  be chance.

## [2.4.0] - 2026-12-27

### Added

- **Missions: the site shows you one thing at a time.** Now and then, in a corner of the screen,
  something you have not tried yet turns up, picked from what you use: getting ready for an event
  with the deck you open most, checking your list, following a deck. It takes you to the right page
  with two or three steps to follow, or you skip it and it does not come back. What you already use
  is never suggested.
- *Missions*, in the menu, has them all, and there you can tell the site to stop suggesting them.
  What you have used is remembered by your browser only.

### Fixed

- From a player's page, opening one of their opponents left the previous player's figures on screen.

## [2.3.2] - 2026-12-27

### Changed

- **The suggested list lets you choose which lists it is built from**: every list, Top 8 only or
  winners only. The choice was already there, but only above the card tables.

### Fixed

- **The filters under "More filters" did nothing.** Country, tournament type, level, placement,
  *Has the card* and all the others in that panel ignored what was picked, on every page. They
  apply it now.
- **The matchup grid never finished loading** when opened from another page or after a change of
  filter: it kept asking for the same figures. It asks once now, stays on screen while the new
  ones arrive, and without a set chosen answers in a third of the time.
- Moving over an active filter lit only half of its border.
- On a phone the notices came up over the bar at the bottom and could not be read. They now sit just
  above it.

## [2.3.1] - 2026-12-26

### Changed

- **The Discord server has been rebuilt in English**, with fewer channels and one, `italiano`,
  for those who prefer Italian. The Monday report is in English too.

## [2.3.0] - 2026-12-26

### Changed

- **metanalysis is now called Starflash**, with a new logo. It is the same site: accounts,
  lists and collection are where you left them.
- **The new address is starflash.vincenzodisieno.org.** The old one takes you there, so links
  you saved or shared still work. The first time you will have to sign in again.

## [2.2.0] - 2026-12-26

### Added

- **Bugs and ideas.** A page to say what does not work and what is missing, with no account
  needed, and a link at the bottom of every page that remembers where you came from. The
  requests collected are public with their state, and with an account you can say you want
  one too.
- **Follow decks and players, and say which player you are.** The overview opens with *For
  you*: your latest results and what changed for those you follow. Only you see it.
- **The Monday summary.** One mail a week with your results, those of the players and decks
  you follow, and the most played decks of the weekend. It is sent only if you ask for it,
  and a link turns it off.
- **Season standings** on every organizer's page: who took the most points at their
  tournaments, set by set. The link is made to be sent to the store's group.
- **Send a friend the list you checked.** *Copy the link* takes them to the same result,
  with no account.
- **Discord commands.** `/meta`, `/deck` and `/matchup` answer in the servers that added the
  bot. The link to add it will appear at the bottom of the pages once it is active.

### Changed

- The sign-up page says what an account is for and what you can do without one.
- Account mails (confirmation, password, invitation) arrive in the language you were using
  the site in.
- Links to a list and to an organizer show a preview in chats.

## [2.1.0] - 2026-12-26

### Added

- **How many copies to play.** The cards of a deck show how the lists with 0, 1, 2 and 3
  copies did, each with its number of lists, coloured against the deck's own rate.
- **The next set.** The catalog reads the new version of the official site and already
  holds the first cards revealed for *Legacy of Skywalker*.

### Changed

- **Matchups: what really happened comes first.** The grid opens on the recorded rates and
  not on the expected ones, which made matchups lost over a few matches look almost even.
  The expected rate is one tap away.
- **The grid fills the screen**: it opens on every deck, not on the first fifteen.
- A deck's opponents, and those of a list you check, show the recorded rate with the
  expected one beside it.
- **Pages open at once** after a data update too, when the first visit used to wait a few
  seconds.

### Fixed

- Cards and news update again: they had been still since mid December, when the official
  site changed its structure.
- Saving a list of your own or a copy in your collection no longer empties the data kept
  ready for everybody.

### Removed

- The internal page of the paid plans: the site is free.

## [2.0.0] - 2026-12-25

The site has been redesigned from scratch, page by page: the answer first, then the
numbers it comes from, and all of it readable on a phone.

### Added

- **Explore the data.** The page for the questions no other page asks: choose what
  goes on the rows and on the columns (deck, leader, base, card, opponent, player,
  week, country, organizer, event size and more) and which figure to read. Eight
  questions are ready made, with a chart over time and a CSV.
- **Check a list: a real verdict.** Paste a list and read how much that deck wins
  against the field, how many pillars you have, how the lists almost identical to
  yours did, who you are favoured against, and which cards to add and cut, each with
  its reason. A published list can be checked too, with one tap.
- **Overview: the format in six sentences.** The most played, the strongest, what
  beats it, the hidden gem, the trap, what is growing. They appear only when the data
  can back them. Beside them, the **map of the meta**: the most played on top, the
  winners to the right.
- **Search everything.** Decks, cards, players, events and pages from one box, also
  with Ctrl K.
- **Prepare an event: the day.** For your deck, how often it would finish on a
  given record for the number of rounds. From the calendar, *Prepare* opens the page
  already set for that event.
- **Compare periods**: the most useful comparisons are ready made, and *Where people
  play* compares a country with the rest of the world.
- **Decklists by several cards at once**: the lists that play all of them.
- **Players**: the format, set and period filters now work on a player's page too.

### Changed

- **The filters are always in view**, with how many decks and events they hold, on
  every page. The period is picked from shortcuts, format changes or dates.
- **The menu is split by what you came to do**: the meta, get ready, the archive. On
  a phone there is a bar at the bottom with the most used pages.
- **Matchups: the colour follows the expectation.** Cells with two matches are no
  longer the brightest: the colour says how one-sided a matchup is *and* how well
  proven. The recorded percentages are one tap away.
- **Over time**: one chart for the decks you choose and, below it, every other deck
  with its own line, sortable by growth.
- **A deck's page has five views**: overview, cards, suggested list, matchups, lists
  and pilots.
- **An event's page has five views**, each with its own address: even a single round
  can be sent to someone.
- **Numbers follow the language**, decimals and thousands included.
- **Explanations sit behind the question mark** next to the titles instead of in the
  middle of the page.
- **The notes of a new version no longer cover the page**: one line at the bottom of
  the screen, to open when you like.
- **Lighter pages**: they arrive compressed, and the trend of the whole archive weighs
  a tenth of what it did.
- **The site counts visits** and errors, without cookies and without knowing who you
  are, to learn what to improve.

### Fixed

- **Decklists**: the placement filter removed nothing.
- **Calendar**: it came up empty with *Premier* chosen in the filters.
- **Cards sharing a name**: looking for lists with a card also returned lists with a
  different card of the same name.
- **Language**: on a first visit the news came in English, the sign-in page opened in
  English even from the Italian site, and the date pickers followed the browser's
  language.
- **Signing in**: one person's failed attempts could lock everybody else out for a few
  minutes.
- **Site updates**: when the data did not answer for a moment, anybody who had been on
  the site before got an error page everywhere.

### Removed

- **The strip about the weekend in progress** and the old home page's duplicate boxes:
  what they said is in the sentences, in *Who won this weekend* and on the *Weekly* page.

## [1.30.2] - 2026-12-11

### Changed

- **Faster pages.** The statistics (the deck ranking, the matchups, preparing for
  an event and the rest) were computed from scratch on every visit, and the
  heaviest took tens of seconds. A result is now reused by everyone until the
  data changes: a page someone else has already opened arrives at once. When an
  import finishes or someone saves an edit, the numbers update straight away;
  the first visit after an update takes as long as before.

## [1.30.1] - 2026-12-11

### Fixed

- **Pages that sometimes failed to load.** When several statistics were being
  computed at the same time, for example opening the deck ranking while others
  were browsing it, some requests failed and part of the page never arrived. It
  happened with every format.

## [1.30.0] - 2026-12-08

### Added

- **Prepare for an event: your games on Karabast.** At the bottom of the page you
  can upload the export of one of your decks' games on Karabast (the opponents
  CSV, from the deck's page) and get a report: how many games you won compared
  with an average deck against the same opponents, with the margin and how sure
  it is; which field decks you have met too seldom; and, for each opponent,
  whether you are ahead or behind. With your deck picked in the panel above you
  also see its tournament figures. The file is not saved.

### Changed

- **Prepare for an event: a warning on the country filter.** With a country in
  the filter bar the matchups come from its events alone too, and they are few: a
  deck with a dozen matches could end up first. A warning now shows under the
  *One country's field* box, with a *Use matchups from everywhere* button that
  moves the country from the bar to the box.
- The guide explains why, in a varied meta, the ranking against the field looks
  much like the Win % one, and when it changes.

## [1.29.0] - 2026-12-08

### Added

- **Prepare for an event: one country's field.** The new *One country's field*
  box picks a country, and the field's shares are read from its events alone;
  matchups and win rates stay those of the whole scope. It answers "what do I
  bring to an event in Italy this weekend": the field is the one played in Italy,
  but every matchup is read on the matches played everywhere, and a deck nobody
  brings in Italy stays among the candidates with its record. Under the box you
  can read how many entries the field comes from, to know how far to trust the
  shares. For worldwide matchups, leave the country empty in the filter bar.

## [1.28.1] - 2026-12-05

### Fixed

- **Cut shows the figure it sorts by.** Sorting the column lined decks up by how
  far they cleared their expectation, but the figure on top was the rate, and the
  column looked out of order. The figure on top is now **how many times the
  expected rate** the deck makes the cut: 1× is what any deck would do at the
  same events, 1.5× half as often again. The rate with its expectation, the raw
  rate and the entries stay underneath, and the column is now simply **Cut**.
- The same figure shows on the **archetype** page, in the **players** column, in
  *Makes the cut* on the **card** page and on the **Meta over time** chart, which
  has a reference line at 1× like the one at 50% on win rates.
- **Meta over time**: the change in the number of decks was shown as a
  percentage.

## [1.28.0] - 2026-12-05

### Changed

- **Top 8 % becomes Cut %.** Finishing in the top eight happens to half the room
  at a 16-player event and to one player in a hundred at an 800-player one, so
  the old column lumped together things that cannot be compared. It now counts
  how many entries make it through their event's **real first cut**: the top
  cut, whether a top 4, a top 8 or a top 16, and **day 2** at two-day events.
  Under the figure sits the **expected** rate, how often any deck would make the
  cut at the same events, and that is what it is read against: 20% against an
  expected 13% is excellent. Sorting the column puts first whoever clears their
  expectation by the most.
- The same goes for the **players** column, for *Makes the cut* on the **card**
  page and for the **Meta over time** chart, where hovering a point shows that
  week's expected rate. Pilot palmarès are still top 8s and titles.

### Fixed

- **Meta over time**: hovering a point on the cut or deck-count chart showed the
  win rate instead of that chart's value.

## [1.27.2] - 2026-12-02

### Fixed

- **A shared link to the home page has its picture.** Pasting the site's address
  into LinkedIn, Discord or a chat showed text only: it now shows the site's
  card too, as tournaments, lists, players and archetypes already did.

## [1.27.1] - 2026-11-26

### Fixed

- **Icons cuts Homeworlds from 27 November, not the 20th.** Icons 2027 Edition
  cards are tournament legal from 27 November, a week after the set reached the
  shops: the events of the weekend in between were still played without them.
  The *from Icons on* period now starts on the 27th, and those events are back in
  the stretch that follows the 10 November suspensions.

## [1.27.0] - 2026-11-24

### Added

- **Homeworlds before and after Icons.** The release of Icons 2027 Edition on 20
  November cuts Homeworlds the way a ban does, and in the *Period* filter every
  intermediate change also offers *from here to today, and everything after*. So
  Homeworlds can be read whole with Icons included, only from the 10 November
  suspensions on, or only from Icons on. The ban registry lists the release as
  *Released*.
- **Data Vault's suspension in Eternal**, from 24 November, is in the ban
  registry and cuts the Eternal periods.
- **The 2026 gift box in the catalog.** Its three Icons promos (Moff Gideon,
  General Veers, Chewbacca) are not in the official database yet: the catalog
  takes them from swudb and attaches them to the Icons cards they reprint.

## [1.26.0] - 2026-11-20

### Added

- **How sure every win rate is.** The meta win rate now shows the interval it
  falls in with 95% probability, and its colour is its band: green when the deck
  beats the field beyond reasonable doubt, red when it loses to it, plain when
  50% is still inside the interval, grey when there are too few matches. Green
  used to start at a fixed 52%, which on a fresh set was noise. The deck page
  spells the band out, and interval and band are in the CSV too.

- **Who plays a deck best.** Every archetype page lists the pilots with the
  most titles and top 8s on that deck, with their record, and the archetype's
  palmarès: how many top 8s, how many titles and how many top 8s became a
  title. Finished events of 16 players or more count.

- **Lists with a card, and their record.** Decklists can be filtered to the
  lists that run a card, or that do not, and the table opens on the record of
  every list the filters leave. It is how to see the real lists behind a card's
  edge.

- **A deck's signature cards.** On the archetype page, main-deck cards the deck
  plays far more than every other deck on the same leader aspects carry a
  *Signature* label: they say what sets the deck apart from its colours, which
  inclusion alone does not. The ratio is in the CSV too.

- **Play on Karabast.** From the suggested list, an imported list or the page of
  a real list, one button copies the list and opens Karabast: add a deck and
  paste it.

- **Share × wins.** A third view on the Meta page puts every deck on a chart: how
  much it is played up the side, how much it wins against the meta across, with
  its interval and the 50% line. What you will face and what wins, together but
  not folded into one number.

### Fixed

- **More lists read from melee.** Some events publish a list only in the
  player's detail, the panel that opens on hover, and not in the standings: on
  one November event 2 lists of 24 were visible. The import now reads them from
  there too. Events already imported are updated the next time an import rereads
  them.

## [1.25.0] - 2026-11-19

### Added

- **Prepare for an event.** A new page, from the button on the Meta page: pick
  the field you expect — start from the scope's meta, change the shares, take
  out the decks you do not expect to meet and add the ones you do — and the page
  says which decks do best against that field, and how much the field helps or
  hurts each of them compared with usual. Pick your own deck to see every
  matchup with its weight in the field, and open from each one the deck's page
  with the cards that do best against that opponent. The field and the deck stay
  in the address, so a preparation can be sent to a team-mate.

## [1.24.0] - 2026-11-16

### Changed

- **The standings are back in relevance order.** The impact introduced in
  1.23.0 folded two questions into one number: a deck played everywhere that
  wins 49% sank to the bottom, and one that wins but is rarely played never
  showed up. The two questions now stay apart. **Relevance %**, beside the name,
  says what you will face and is the default order. To see who wins, sort by
  **Meta win %**, with an eye on the matches beside it. The Impact column is
  gone, from the CSV too.

## [1.23.0] - 2026-11-16

### Changed

- **The standings are ordered by impact.** Relevance ranked almost by
  attendance alone: win rates all sit close to 50%, and a deck that loses but is
  everywhere stayed near the top. The new **Impact** column is the meta share
  times the points of meta win rate above 50%: a deck that breaks even is worth
  zero however many play it, one that loses goes below zero and to the bottom.
  Relevance and meta win rate stay as columns. *Meta over time*, the matchup
  matrix and the top decks on the home page follow the new order too.

### Fixed

- **The suggested list keeps to bases that change the number of cards.** With
  Data Vault the main deck is 60 cards, with Thermal Oscillator 45; it used to be
  50 every time. The same goes for checking an imported list, which flagged a
  45-card main as short and accepted a 50-card Data Vault.

## [1.22.0] - 2026-11-16

### Changed

- **The standings are ordered by relevance, not by score.** The *Total* column,
  the 0-100 score with hand-picked weights, is gone. In its place is
  **Relevance %**: a deck's meta share multiplied by its win rate, as a share of
  the whole field. It adds up to a hundred like the share and is read against
  it: above means a deck that wins more than average, below one that wins less.
  *Meta over time*, the matchup matrix and the top decks on the home page follow
  the same order.

### Added

- **Meta win %**, in the standings and on every deck's page: the win rate
  against the field weighted by relevance, instead of against whichever
  opponents the deck happened to meet. Compare it with the same deck's Win %:
  higher means it beats the very decks that matter, lower that its record was
  made against little-played opponents. Matchups with few matches are smoothed;
  the raw version sits underneath. Both are in the CSV too.

## [1.21.0] - 2026-11-15

### Added

- **The record in a tournament's standings.** Next to each player are the
  matches won, lost and drawn at the event, final cut included; a bye counts as
  a win. It is in the standings CSV too.

### Fixed

- **Saturday's tournaments are complete on Sunday morning.** The ones that
  ended after the last evening import, in practice all of the Americas, stayed
  *In progress*, with no winner and the mid-day standings, until Monday or an
  import started by hand. The morning import reads two days in a row, and when
  the first had no events the second was read before the search had finished,
  and came back empty. The Monday catch-up, which rereads the week for lists
  uploaded late, did the same: every day with events that followed one without
  was skipped.
- **The record on a list's page counts a bye as a win**, as the guide says and
  as the tournament counts it. Most byes used to show as a draw.

## [1.20.2] - 2026-11-14

### Fixed

- **The card catalog updates every night again.** Since 7 November the nightly
  update stopped before reading any set, so cards, printings and translations
  published since then did not show up. The cause was the A Lawless Time Weekly
  Play promos, which the update mistook for a duplicate and deleted every night
  only to recreate them: once they were in someone's collection they could no
  longer be deleted, and the whole update stopped there. They are now a set like
  the other Weekly Play ones, and their price history, translations and wishlist
  entries no longer start over every morning.

## [1.20.1] - 2026-11-09

### Changed

- **November 2026 suspensions.** Chimaera, Koska Reeves, Neel and Aggressive
  Negotiations are suspended from Premier. The announcement came on Sunday 9
  November, effective immediately; here they count from the 10th, because that
  Sunday's events had already been played with the old pool. *Bans and
  rotations* carries the announcement, and the *Period* filter opens a new
  period from the first event on the 10th.

## [1.20.0] - 2026-11-07

### Added

- **Goals on the wishlist.** A goal is a rule, such as «3 copies of every card
  in Legends of the Force»: you pick the set (or every expansion), how many
  copies and what counts as a copy. That can be any printing, promos and
  reprints included, only the set's own printings, or each version or printing
  on its own. It shows only the cards you are missing and keeps itself up to
  date as you add them to the collection. From the catalog, *Make a goal for
  this set* opens it already set up.

### Changed

- **The wishlist shows only what is missing.** Complete single cards leave it,
  and the number beside each card is how many copies you are still looking for,
  not how many you want in all.
- **Wishlists start over.** The ones saved so far and their shared links have
  been deleted: they were full of cards people already had.

### Removed

- **Add to wishlist from the catalog**, replaced by goals.

### Fixed

- **Events in progress.** An event imported while it was being played showed
  whoever led after the last closed round as its winner. Now, while melee still
  has a round open, the event is *In progress*: no winner, standings marked as
  provisional, and its placings stay out of conversions, Top 8, event wins and
  the placement filter until it ends.

## [1.19.0] - 2026-11-07

### Added

- **Minimum level filter.** "Planetary Qualifier and above" keeps PQs, Sector
  Qualifiers, Regionals and Galactics and drops the smaller events. It works on
  the meta, matchups, tournaments and players; the order of levels is set in
  *System*.
- **Wishes by version.** A wish can be the card in any version or one printing,
  such as the Hyperspace Foil: plain copies do not complete it.
- **Wishes from the catalog.** One click adds every card in the view, four ways:
  up to 3 copies for play, one per card, one per version (Prestige and Showcase
  included) or one per printing, foil and hyperspace included. It counts what
  you already have and tells you how many copies are missing.
- **Jump to a part of the set.** Beside the catalog grid, or at the top on a
  phone: leaders, bases, each aspect, Showcase, Prestige and prizes, one tap
  away.
- **Find a deck in the standings.** Typing a leader or a base leaves only the
  matching decks, each with its place.

### Changed

- **The wishlist + starts from the copies you own.** With two copies, the first +
  asks for a third instead of calling the wish complete; there is also
  *Complete to 3*.
- **The suggested list's sideboard looks at results.** After the cards nearly
  every list keeps, the slots go to the ones whose lists win more, not to the
  ones kept out of habit.
- **The suggested list starts closed.** On an archetype's page the card tables
  are back at the top; the list opens by tapping its title, and if you leave it
  open it stays open on the other archetypes too.

### Fixed

- **A list's comparison with its archetype** uses the other lists of the same set
  and format, without the list itself. It used to take every list ever and count
  this one too, so a card only that list played showed up as "3% of lists".

## [1.18.0] - 2026-11-06

### Added

- **A ready list for every archetype.** An archetype's page has a list built
  from its results: the cards nearly everyone plays, plus the ones whose lists
  won the most against the lists without them. A card that did well over many
  games counts for more than one that did well once, so the list follows real
  use rather than one lucky weekend. One click copies it in swudb's format, or as
  text, and the panel folds away for anyone who does not want it.
- **How much of a list you already own.** Under the suggested list and under
  every imported list: the share you own, the missing cards, what completing it
  costs and which copies are lent out right when you need them.
- **Import a list.** Paste swudb's JSON or a text list: the site recognises the
  archetype, marks every card as pillar, common, rare pick or never played, says
  what is missing compared with the other lists and shows the matchups. A list
  from a past meta is compared with the last expansion its archetype was played
  in.
- **My lists.** Imported lists can be saved, stay private and can be shared with
  a link you can withdraw at any time.
- **Wishlist.** The cards you want and how many copies in all: the ones you
  count in the collection are taken off by themselves. Filled from a list in one
  click or from a card's page, and shared with a link: whoever opens it with an
  account sees which of those cards they have to give you.
- **Missing, for play.** In the catalog, besides the cards you lack, the ones you
  hold fewer than three copies of (one for leaders and bases), across every
  printing.
- **CSV export** of the standings, the matchups, an archetype's cards and a
  tournament's standings, with the filters you have on.
- **A card's name shows the card**: hover it, wherever it appears.
- **Easier *Count copies***: a sticky bar with the language, a field to jump to a
  collector number and a way back to the top.

### Fixed

- **Secrets of Power's gold and rose gold serialized** sit under the card's
  Prestige. They used to land among its plain printings, where nobody looked
  for a prestige; copies already counted stay and move under the Prestige.
- **The catalog keeps loading** the next cards after coming back from a card:
  before, it stopped at the bottom of the list.
- **Coming back from a card, the catalog is where you left it**, not at the
  start of the expansion.

## [1.17.0] - 2026-11-06

### Added

- **The catalog can be searched.** One box reads every card's name, text, traits
  and keywords, in English and in every translation: "Annientamento" finds
  Vanquish, accents are not needed, and "SOR 10" goes straight to that printing.
- **Real filters.** Aspects (including "exactly these" and "no aspect"), type,
  arena, rarity, version, traits, keywords, artist, unique cards and ranges of
  cost, power and HP. They combine, and all of it goes into the address: a
  filtered search is a link to send.
- **A page for every trait, keyword and artist**, reached from the card's page:
  every Mandalorian, every card with Sentinel, every card by one illustrator.
- **Your collection in the catalog.** With an account you can show only the cards
  you have, the ones you are missing, the ones lent out or borrowed; a summary
  says how many copies you have, what they are worth and how much of an
  expansion you already own. *Count copies* puts a − and a + under every
  printing of every card (plain, foil, hyperspace, hyperspace foil), to fill in
  the collection while browsing.
- **From one card to the next in the set.** The card's page links to the
  previous and the next card, on the same version and with the arrow keys too:
  a binder can be filled in without going back to the catalog each time.
- **Loans with a date.** You can say when a card is due back, and lateness shows.
  You can mark only some of the copies returned, and there is a history with
  each person. In the catalog, under *Lent out* and *Borrowed*, every loan shows
  the picture of the copy that went out.

### Changed

- **A copy's language is yours to state.** Until now, if you did not pick one,
  every copy was recorded in the language you were reading the site in, so a
  binder of English cards came out Italian. It now starts as *Not stated*, and
  the languages recorded so far have been cleared, because they were almost
  always the site's and not the card's. If you had the same printing in two
  languages it is now one row holding every copy, and loans stay where they
  were.

### Fixed

- **A borrower can see the loan.** The card shows the copies somebody lent you,
  and the catalog lists them under *Borrowed*: before, they showed up nowhere.
- **The catalog's card count** no longer says "0 cards" when the page opens.
- **No reload needed after signing in.** After you signed in, the site kept
  showing you signed out until you reloaded the page.

## [1.16.3] - 2026-11-06

### Fixed

- **A tournament's winner is whoever won the final.** An event imported after
  its final but before melee updated its standings gave first place to the top
  seed, even when the other finalist had won: it happened to the Utrecht Regional
  Championship. The top cut is now ordered by the bracket, so winners, placements
  and top 8 counts are right, for events already in the archive too.
- **Homeworlds prizes all sit under their event.** The new event pack cards of
  the Homeworlds Regional and Sector Qualifiers were filed under a heading of
  their own, with no expansion, as if they came from another event.

## [1.16.2] - 2026-10-12

### Fixed

- **A day with no tournaments made the whole backfill fail.** Yesterday's fix
  taught the import to stop when it cannot read the calendar, and an ordinary
  Wednesday — when nobody simply plays — looked exactly like that: a month-long
  recovery died on its second day and threw away the tournaments it had already
  found. An empty day is now an empty day, recognised by the shape of the table
  rather than by the sentence written in it, which changes with the site's
  language.
- **One unreadable day no longer takes the others with it.** It ended the whole
  run; now it is listed with its date and its reason and the remaining days carry
  on. If no day in the window can be read the import still stops: that is not a
  bad day, that is the site having changed again.

## [1.16.1] - 2026-10-12

### Fixed

- **Tournaments stopped entering the archive and nothing said so.**
  swu-competitivehub, where the site reads each day's list of events, rebuilt
  its pages: the table changed and the date has to be written another way. Our
  reader was looking for the old page, found no events, and a day with no events
  is indistinguishable from a day nobody played — so the import closed as a
  success and the archive stood still. The list is now read from the new pages,
  and if the source changes again the import stops with an error instead of
  pretending it finished. Days left behind are recovered by running the import
  again over that range of dates.
- **An event that cannot be read now says so.** It happens for a legitimate
  reason — melee has not published that tournament's rounds yet — but the count
  of saved events and the count of found ones did not add up and the reason
  appeared nowhere. The import's result now lists the link, the stage and the
  reason, ready to be handed back to the import once the source catches up.

## [1.16.0] - 2026-09-28

### Added

- **A tournament can be followed while it is being played.** Until now an event
  entered the archive when it appeared on swu-competitivehub's calendar, which is
  often after it finished — and some events never appear there at all. Its melee
  link is now enough: standings, pairings and lists refresh on every pass, so a
  tournament can be read on the site while it is still running.
- **The standings are read the way you want.** Three new choices above the
  table: **at what grain** to count — leader and base as always, or the leader
  alone, the base, the aspect, the leader's pair of aspects, or the set it comes
  from — **over which decks** to read it: every deck, those that made Top 8, or
  the winners alone — and **how to draw it**: the usual table or a bar chart.
  Three different questions about the same matches, and until now the site
  answered one.
- **The bar chart.** Length is the meta share, scaled to the tallest bar listed;
  beside it a smaller bar for the distance from a 50% win rate, drawn from the
  middle — right of the line wins more than the field, left of it less. The
  numbers stay written next to the bars: the scale is there to compare, not to
  replace them. On a phone it is the view that reads best.
- **Aspects as a way in.** Grouped by the *leader aspects*, the format reads as
  a dozen coloured rows instead of three hundred: for somebody starting out it is
  often the only comprehensible view of what is being played.
- **Two scopes compared.** A new page that takes two slices of the archive and
  shows the distance between them: "how it was before the ban and how it is
  after", "does Europe play the same game as North America". Each side is an
  ordinary scope with its own filter bar, and the move is drawn from the middle —
  right of the line grew, left of it shrank. A deck missing from one side is a
  zero share but has no win rate: it was not played, it did not lose.
- **What the field is made of.** Above the standings, a panel that groups the
  whole field and shows two readings side by side for each group: how much of the
  room brings it, and how much of it wins, with the distance between the two.
  Bases come in three kinds — plain, Force or splash, with an ability — because
  those are three different deckbuilding decisions; the second grouping is the
  Force trait on the leader, which is a different thing despite the shared name.
  It shows what the standings cannot: every archetype is a few points of the
  field, and a habit shared by a third of the room is invisible until the field
  is grouped by it.
- **You pick the standings' columns.** On a computer they switch on and off, and
  the choice survives a navigation. Two new ones: **Record**, with wins, losses
  and draws spelled out, and **Games %**, games won rather than matches.
- **The matchup matrix is read the way you want too.** The same six axes as the
  standings — and **by aspect it is four rows by four columns, so it fits one
  screen**, where the archetype one has to be searched. Plus the choice of what a
  cell counts: matches or games, as a percentage or as a record. A match is won
  by whoever takes more games, so the two units disagree on purpose: a deck that
  wins 2-1 and loses 0-2 is above the field on matches and below it on games.

### Changed

- **The standings start sooner.** On the *Meta* page you scrolled nearly two
  phone screens before the first deck. The two context panels — what the field is
  made of, data coverage — now state their most important line and keep the rest
  behind a *See all*; the links to the other readings sit beside the heading
  rather than in a band of their own, and the scope strip is one scrolling row
  instead of three wrapped ones. Nothing was removed: the first row of the
  ranking is simply 600 pixels higher on a phone and 225 on a computer.
- **Placement is no longer a filter buried in the standings' bar.** It is one of
  the three choices at the top, *Over which decks*, where it can be seen. It was
  one of the most asked questions and one of the least found.
- **Every choice lives in the address.** "The format by aspect, winners only" is
  a page you can send somebody, and the browser's back button walks the readings
  instead of leaving the page.

### Fixed

- **The matrix stayed empty when its data arrived after the page.** It showed on
  anything that made the archive be read again: the grid knew how many rows to
  draw and drew none of them.

## [1.15.0] - 2026-09-24

### Added

- **Every card has a page of its own.** A card's name, in a list or in the
  catalog, now opens its own page: the art, **the card's text** in your language,
  the deploy box and epic action of leaders, the official rulings where there are
  any, price and printings, and below them which decks play it and how much
  better or worse those decks do. Until yesterday the catalog could show a card
  but not link to one: the panel that opened over the grid had no address to send
  anybody.
- **Card text, translated.** The catalog stored a card's numbers and its picture
  and nothing it says. Now it keeps the text too — card text, deploy box, epic
  action, keywords, uniqueness, artist — in your language wherever the publisher
  has translated it. Until a new set is translated those cards stay in English
  rather than reading empty.
- **A tournament says what was in the room.** Three new tabs on an event's page:
  what the room was made of **against the field** — which decks it had more of
  than the rest of the format and which fewer — the cards seen there and nowhere
  else, and the **bracket** of the top cut, from the first pairings to the final,
  every name opening that player's list.
- **Where people play.** A page per country: the venues that have run
  tournaments, with the organizer and how much they have drawn, and the events
  already announced. An organizer's page is now public — what they run, how many
  players, since when; contact details stay behind a permission, where they have
  always been.
- **The catalog leads to the card, and coming back you are where you were.**
  Touching a card in the grid no longer opens a panel over it: it opens its page.
  Coming back, the grid is as it was, with the cards you had already scrolled
  past and in the same position.

### Changed

- **The *Card usage* page is gone, and nothing is missing.** It asked you to pick
  a card from a menu and then answered exactly what that card's own page answers.
  That answer, filters included, now sits at the bottom of the card's page, and
  the old addresses lead there by themselves.
- **Inside a tournament, the matchup matrix has been removed.** Over a single
  event nearly every cell rested on one match: forty rows of dots saying nothing.
  In its place the *Event meta* tab now says what the standings do not — **which
  decks that room had more of than the format does, and which fewer** — instead
  of restating the standings in other words.

### Fixed

- **Italian pages arrived in English on a first visit.** Opening an `/it/...`
  address without having been on the site before returned the English page from
  the server, translated a moment later by the browser — which is exactly what a
  search engine and a shared link's preview see.
- **Card translations had not updated since September.** Every language import
  failed silently on a field that does not exist, so names and subtitles were
  frozen at that date and card text never arrived at all.

## [1.14.0] - 2026-09-24

### Fixed

- **A list's cards no longer all fall under "Other".** Anyone reading the site in
  a language other than English saw every unit at the bottom, with no split
  between ground and space: the grouping looks for the card's arena and was
  handed it translated. Lists divide into ground units, space units, events and
  upgrades again, in every language.


### Added

- **The aspects left in the deck.** Under every list, and on every archetype's
  page, how many copies carry each aspect: the answer to the question asked at
  the table when a card is taken from a deck and its aspect has to be named.
  Copies are counted rather than names, a card with two aspects counts under both
  - so the shares add up past a hundred - and cards with no aspect get a line of
  their own, because they are the ones that make the guess fail. On an
  archetype's page the numbers are the average list, not the sum.
- **What a list does that its archetype does not.** Beside the cards, three
  lists: the cards fewer than a third of the others run, which are the choices
  whoever built it made; the ones run in a different number of copies than most
  lists choose; and the ones at least 80% run that are missing here. The
  thresholds are the ones the archetype page uses to split core, common and
  flexible.
- **The player ranking.** Three new columns to sort by, written the way the meta
  table writes the same idea — the corrected figure on top, what it rests on
  underneath: **match win %** corrected for how much someone has played, **top 8
  %** over events with a cut, and **winning events**, how many tournaments they
  left having won more matches than they lost. The correction is the one the archetypes
  already use: the less evidence there is, the closer the figure sits to the
  field, so three matches won out of three no longer beat three hundred at 65%.
  With the country and period filters it becomes a national ranking.
- **A player's page says what they play and how it goes.** Four new boxes: the
  archetypes they have brought with the record of each, how it has gone month by
  month, their personal matchups against the other archetypes, and the opponents
  they have met most often, each with its leader's art or their photo: a deck is
  recognised by its leader before its name is read. Entries with no published
  list do not count as an archetype — they outnumbered any real deck and would
  have won every ranking — but their matches stay in the record, because they
  were played.
- **The sideboard says how common each answer is.** Beside every card, how many
  of the archetype's lists keep it there: the one everybody has is the shared
  plan, the one only they have is their own read of the field.

## [1.13.2] - 2026-09-24

### Changed

- **A list's page shows the base the player actually ran.** It used to show the
  archetype: the common bases of each aspect count as that aspect, so where the
  card should be it read *Vigilance* - and fourteen different bases stand behind
  that word in one set alone. The card is now named, with its art, and the
  archetype it is counted as sits under it. The rankings and the statistics keep
  counting by aspect, which is what makes decks comparable.

## [1.13.1] - 2026-09-24

### Fixed

- **A list melee no longer serves is no longer emptied.** When a decklist page
  is deleted or made private, melee answers with a page holding no cards. The
  reread took that for an empty list and deleted the cards already recorded; it
  now leaves the entry alone and marks it to be read again.

## [1.13.0] - 2026-09-09

### Changed

- **Lists read in your own language.** A list registered in French arrived on
  screen in French, with empty picture tiles, among rows written in English.
  Every card that resolves now carries the name and the art of **your**
  language, whatever the language it was registered in; the original text stays
  readable on hover, because it is what explains a row that did not resolve.
- **A reprinted card is no longer an ambiguous name.** *Ouvrir le Feu* stayed
  unresolved because Open Fire exists in two sets, while the same list written
  in English resolved without trouble. They are two printings of one card, and
  they are now read as such.
- **The standings decide the leader and the base.** Where the event's standings
  and the list's title disagree, the standings win: melee builds them from the
  deck the player registered, while the title is the player's to type. The list
  only fills in what the standings left empty.

### Added

- **A list's page says what became of the list.** Complete, rejected by melee,
  read only in part, or never published: they all looked alike, because what
  reached the screen was the same nothing, and telling them apart meant opening
  melee.
- **Answers that hold for one list only.** Some words in a decklist are not
  misspelled cards: they are notes, or names typed from memory. Linking them to
  a card for ever would be a lie about the next list that writes them, so they
  can now be answered **for that list alone**, and later rereads respect it.

## [1.12.0] - 2026-09-09

### Added

- **A page for the names answered by hand.** Until now a link between a name and
  a card was made on the unresolved cards page and then vanished from view: there
  was no way to know how many there were, who wrote them, or what they were still
  holding up. They are all listed now, marked **needed**, **redundant** - the
  automatic rules already get there - or **a guess**, and can be removed.

### Changed

- **Citations carrying a collector number resolve on their own.** A list writing
  `009/264 - S - Dark Maul, Sith Avéré` now finds the card with nobody linking it
  by hand.

### Fixed

- **A name several cards share is no longer guessed.** The protection existed but
  missed the very case it was written for: a name written on its own already had
  an answer before reaching the check, and answered with whichever card came back
  first. It now stays unanswered, and shows up among the unresolved cards.
- Removing a link that is not there no longer reports that it was removed.

## [1.11.0] - 2026-09-07

### Changed

- **Decklists are read the way melee publishes them.** Until yesterday we read a
  block of plain text and inferred the rest: the zones from four words inside
  that text, and the leader and base from the list's **title** whenever the text
  gave neither. The title is the player's to write, and one archetype came out of
  it whose leader was nine hundred characters of card list. Now the real list is
  read: the zones are the sections melee itself draws, and every card carries the
  link melee identifies it by.
- **A card named like another is no longer a guess.** "Millennium Falcon" is five
  different cards, all legal at once: the written name cannot say which, but melee
  had already chosen when it rendered the page, and that is where we read it now.
  Before, in one case, one of the five was picked at random.
- **A list melee declares invalid no longer counts as a deck.** Its leader and
  base are kept - that mark is about the tournament's rules, not about the names -
  but its cards go nowhere.
- **A list read short is left out of the card percentages.** Where melee declares
  fifty-two cards and we read forty-seven, those five made it look as though the
  player had left them out, and lowered the percentage of every card in that
  archetype. The deck stays, with its archetype and its matches.
- **The coverage box says why a list is missing**: never published, rejected by
  melee, or read short. It was one number, and they are three situations
  belonging to three different people.

### Fixed

- **An alias can no longer be a bet.** Linking a name to a card by hand is worth
  doing for a typo or a translation, but not for a name several cards share:
  "millenium falcon", one `n` short, answered *Piece of Junk* every time, and
  there are five Millennium Falcons, all legal at once. A link like that is now
  refused with the reason, and the right answer comes from the list's own page.
- **Invented titles no longer become archetypes.** A title too long to be a card
  name, or containing an `&` - which no card does - is no longer read as a leader.
  A leader spelled in another language or with a typo still passes: those are real
  decklists, and refusing them to catch the few fake ones would cost more than it
  is worth.

## [1.10.2] - 2026-09-14

### Fixed

- **The site no longer freezes for signed-in readers.** Opening a page while
  signed in sends a dozen requests at once with the same session, and each one
  updated that session and kept it locked until it had finished. A single page
  was enough for them to queue behind each other: the site stopped answering
  everyone, signed-in or not, until the server was restarted a few minutes
  later. It was why the site sometimes would not open, while a private window
  would.

## [1.10.1] - 2026-09-14

### Fixed

- **The home page no longer stalls on a large archive.** The card highlights box
  read every card of every list ever recorded before narrowing to the selected
  period: on an archive of a few dozen tournaments nobody noticed, on the real
  one it held the page until it timed out. It now reads only the lists in the
  period.

## [1.10.0] - 2026-09-07

### Added

- **Bans and rotations, in public.** A page with the format's own history: every
  announcement, the day it took effect, the cards it touched, and the comparison
  between the period it closed and the one it opened - the only two windows in
  which the legal pool did not move. Per archetype, the share before, the share
  after and the points between them. The address carries the announcement being
  read, so a comparison can be sent to somebody.
- **The next four weekends**, at the top of *Tournaments*. Announced events,
  collected from the swu-competitivehub.com calendar and shown as it publishes
  them, with the link back to the announcement. Beside each weekend, how many of
  those events have reached our archive, and a tick on which ones: the gap
  between announced and imported is what no page of results can say.
- **This weekend**, on the dashboard. What has arrived, **who has already won**
  and with what, the **three archetypes on top** - labelled provisional, because
  a weekend half imported is not a metagame - and the comparison with last week
  **cut at the same point of its own week**, because against a finished weekend a
  Saturday afternoon would always read as a collapse. Underneath, when the
  archive was last updated: without that line "3 tournaments" and "the importer
  has not run" read the same. It refreshes itself on Saturday, Sunday and Monday.

### Changed

- **Changing section is instant again.** Since pages started arriving already
  written by the server - which is what makes a link worth sharing and the site
  findable - clicking a menu entry meant waiting for the whole round trip before
  anything was drawn: between a tenth and a quarter of a second, more on a large
  archive. The page now appears at once and the numbers fill it a moment later,
  as it used to. Anyone arriving from a shared link or a search engine still gets
  the complete page: they are two different situations and are now treated as
  such. It holds for **every** menu entry, *Weekly* and *Bans and rotations*
  included - they were the slowest of the lot and now open like the rest, with
  the report and the comparison appearing a moment after the page around them.
- **During the weekend results now arrive every three hours** instead of once a
  day, from early afternoon to late evening. It is what makes the tile above
  worth watching.
- **The weekly Discord report goes out at midday** instead of ten, after Monday
  morning's imports have finished. At ten it had an hour of margin, and a Monday
  with many large events would have posted a report about the week before without
  saying so.

### Fixed

- On *Bans and rotations* every card now **shows its art and its subtitle**.
  Announcements write "Boba Fett", and four leaders answer to that name: from the
  name alone nothing could be drawn without risking the wrong card. The exact
  printing is now recorded by set and number, and **leaders are no longer
  squashed** - their card is printed landscape and sat in a portrait frame.
- In the calendar of upcoming weekends the **link to the announcement sat under
  the scrollbar**, and the line naming the source is now a **link** to their
  listing: where a town is filed under the wrong country - an Italian one under
  the Czech Republic, to name a real case - the error is theirs, and it can be
  checked.
- **How the week moved**, in the weekly report. Every archetype of the week
  rather than the three largest each way: each track runs from where the deck
  stood last week to where it stands now, on one shared scale. It answers "did
  the week move at all", which a list of the three largest cannot - the three
  largest are there every week.
- **Five time shortcuts** above the filter bar - last 7 days, last 30, current
  period, current set, all - each carrying **how many decks** are in it, so
  picking a scope is picking a sample size.
- The trend page now takes **up to six archetypes** chosen by name instead of the
  top of the standings, and plots four metrics: meta share, win rate, Top 8
  conversion and deck count.
- On an archetype's page, under its meta share, **how much it moved over the last
  closed weekend**.
- Coverage on *Tournaments* now also reads **week by week**, and names the
  organiser of the events with no standings.
- **The invite to the Discord channel** at the foot of every page.

## [1.9.0] - 2026-09-07

### Fixed

- **The current period no longer freezes.** Picking the last period of a format
  stored the scope as a closed range, so on the next visit the standings stopped
  at the day it was chosen - missing every tournament played since, with nothing
  on screen to say so. That period now reads "from … to today" and stays true.
- **"Back to the standings" goes back to the standings.** Changing population or
  opponent on an archetype page filled the history, so the back button walked
  through the views tried instead of leaving the page.
- In the weekly report the **archetypes** figure counted the rows shown, so it
  read 12 every week. It now counts the archetypes played.
- In **matchups that moved** the same matchup appeared twice, once per side, and
  mirrors appeared too - which are 50% by construction and cannot move.
- **The deck shown beside a player was the most played one**, and "Unknown" won
  it wherever unresolved lists were the majority. In the players list it is now
  the **latest** deck registered - what they are on now - and in the by-set table
  on their page it is the deck **that got that finish**, beside the placement it
  got. Unresolved lists count towards neither.

### Changed

- **Navigation is a column on the left** on a wide screen. Entries with
  sub-pages unfold, the one holding the page you are reading unfolds itself, and
  the button at the top collapses the lot to icons - with the choice remembered.
  Sign-in, language and theme sit at the foot of the column. Below 1024px
  nothing changes: the top bar and the row of tabs stay as they were.
- Pages now use the width a centred layout was throwing away on a large monitor,
  and on a wide screen there is no longer a bar taking a band off the top.

### Added

- **The week.** A page that answers not "what is the meta" but "what changed
  since I last looked": how many events and entries against the week before, who
  won the biggest ones, which decks rose and fell, which turned up for the first
  time.
- **The matchups that moved**, compared with the same matchup across everything
  played before that week - not with 50%. A matchup at 60% is not news if it has
  always been at 60%.
- **Cards nobody had played**: the ones no list had registered in the main deck
  until that week.
- **Every week has its own address and stays for good.** The archive of all of
  them sits at the foot of the page, and each opens on its own. A week with no
  tournaments gets no page.
- **The report reaches Discord.** On Monday the channel gets the top three
  decks, who won the biggest event, and the link.

### Changed

- The tournament weekend is now one unit across the site: a week runs Monday to
  Sunday, so Saturday and Sunday stay together, and it is named after its own
  Saturday.

## [1.8.0] - 2026-09-06

### Added

- **The Method page.** Every formula on the site explained for the people who
  read the data: the three conventions that hold everywhere, why percentages are
  smoothed and by how much, where the threshold for a grey number comes from,
  how the standings score is built, how cards are read with and without, and
  what we deliberately do not do. In English and Italian, with an entry of its
  own in the top menu.
- It also covers **how the other sites do it**, without caricature: what
  swumetastats' KyberScore does, what swubase declares about its matchups, and
  where our arithmetic differs.
- **Links to the explanation above every table**, for the column you are
  looking at. Where a section has a note of its own, the question mark beside
  its heading opens it there, without leaving the page.
- **Coverage of the scope, declared.** On the meta pages a panel says how many
  events are on record, how many published standings, how many decklists were
  registered, and **names one by one** the events that published nothing. Those
  events are in none of these numbers, and now you know which they are.
- **When it was last updated**, in the same panel: last event imported and last
  run of the importer.
- **Warnings that only appear when they apply.** Pick a cut and the page warns
  that win rates rise by construction. The matchup matrix says mirrors are
  included. Both disappear when the distortion is not active.

### Changed

- **A period with no tournaments no longer empties the standings.** In the days
  after a ban the page shows the previous period, with the warning in plain
  sight and a button to adopt it.
- The **Meta %** column now carries its denominator like the other three: a
  share is a fraction and only half of it was on screen.
- Grey for a weak sample is now one thing across the site rather than three
  versions of it that happened to agree.

## [1.7.0] - 2026-09-06

### Added

- **Every archetype has a page of its own.** Clicking a leader + base pair opens
  a page with its own address, one you can send to somebody: position, win
  rates, meta share, and every figure with the sample it rests on.
- Inside, **what the deck is made of**: cards split into core, common and
  flexible with the threshold written next to each, main and sideboard kept
  apart, and how many copies the lists run of each card.
- **The difference**: how much better the lists that play a card do than the
  ones that, in the same archetype, leave it out. It is the column that says
  whether a flexible card is earning its slot. Left blank when too few leave it
  out for the comparison to mean anything.
- Three buttons recompute the cards over **every list, the Top 8 only, or the
  winners only**, to see what separates a list that wins from one that turns up.
- At the foot of the page, the best and worst matchups and the archetype's real
  decklists.

- The difference now appears only when **both** compared groups have enough
  lists and enough games, and when it does not, it says which of the two is too
  thin rather than leaving a dash.
- Sideboard reach is now the sideboard's own: it repeated the main deck's, so a
  card in a single sideboard read as 100%.

- **The archetype page carries the filters too**, the same ones the standings
  have: set, format, period, country, event type and cut recompute the whole
  page. Narrowing to a scope the archetype was never registered in now says so
  instead of answering "page not found".

- Inside the archetype page, every card now also carries **win rates per copy
  count** (one, two or three) and a **Without** column: the lists that do not run
  it in that zone.
- **Only against.** Pick an opponent and both card tables recompute over the
  games played against that archetype alone. Picking a name in the matchup table
  does the same.

### Changed

- **Card performance is no longer a page of its own: it is inside the archetype
  page.** Everything it showed - copies, the Without column, a single opponent,
  the full matchup list - is there, alongside what the archetype page already
  had. The old addresses still work and land on the right deck.
- **The percentages no longer look alike.** In the card tables a reach is a bar
  as long as itself, a win rate is a cell tinted green or red against the
  archetype average, and the difference stays the only signed number. Below the
  sample floor the cell stays plain.
- **The cut is no longer a filter as well** on the archetype page: it is the
  three buttons over the tables. They were two controls with one name and two
  meanings.
- **The page no longer grows with the deck.** Cards, matchups and lists sit in
  panels that scroll inside themselves: nothing opens and nothing closes, and on
  a wide screen the main deck and the sideboard sit side by side.
- Wherever a leader + base pair appears, the link leads to the archetype's page.
- **In the sideboard, the difference compares the lists that have the card in
  the sideboard against the lists that do not have it there.** It used to
  compare the lists running it in any zone against the ones running it nowhere,
  so a card everybody plays in the main deck read as "nearly every list runs it"
  under the sideboard heading as well.

### Fixed

- **Picking a period no longer freezes the site.** Choosing a period inside a
  set printed the same filter twice among the chips at the top of the bar, and
  from that point the page stopped responding to clicks - on every page, for as
  long as the filter stayed applied.

## [1.6.0] - 2026-09-04

### Added

- **The language is in the address.** `/meta` is the English page, `/it/meta`
  the same one in Italian. A link sent to somebody arrives in the language it
  was copied in, and every page exists in both rather than in whichever one the
  reader's browser asked for.
- Shared links now show a card with the name, the leading figures and who
  played what, not just a line of text.

### Changed

- Public responses may now be cached for a minute: the site carries far more
  traffic for the same data, and what changes when an import lands keeps
  updating.

## [1.5.0] - 2026-09-04

### Changed

- **Pages arrive already written.** Meta, matchups, tournaments, decklists,
  players, the catalog, news and release notes no longer fill themselves in
  after appearing: the content is in the page from the first moment. On a slow
  connection that is the difference between seeing the data and seeing an empty
  frame.
- **A shared link says what it is about.** Pasting the address of a tournament,
  a decklist or a player into a chat now shows the name, the date and a line
  saying what is inside.
- Every page has a title of its own that says what it holds rather than
  repeating the section name: a tournament's page is named after the tournament,
  a decklist's after the deck and who played it.

### Added

- The bottom of every page lists every public section, so there is no need to
  scroll back to the top of a long list to go elsewhere.

## [1.4.0] - 2026-09-04

### Changed

- **The site reads without an account.** Meta, standings, trends over time, card
  performance, matchups, decklists, tournaments, players, the catalog, news and
  release notes all open without signing up and without a login screen in the
  way. A shared link now leads to the page, not to the sign-in form.
- **The home page is the dashboard.** The site's address on its own opens the
  period's figures, the leading archetypes, the latest tournaments and the cards
  of the moment. The old `/dashboard` address leads there.
- An account is still needed for the things the site has to write down — your
  own copy counts, loans, and filters remembered between visits — and for the
  administrative pages, which no longer appear in the menu for anyone without
  one.
- *Try it as a guest* has left the bottom of the sign-in page: it now appears in
  the catalog, in place of the copy count, which is where an account starts to
  be worth having. Whoever uses it stays on the card they were looking at.
- Signing out returns to the home page rather than the sign-in form: what you
  were reading is readable either way.
- A restricted page reached without signing in leads to the sign-in form and,
  once in, back to the page you wanted.

## [1.3.0] - 2026-09-02

### Added

- The collection lives in the Catalog and no longer has pages of its own. Every
  card shows how many of that version you have - the promo tile answers for the
  promo, the plain one for the plain copy - and opening it gives you *Your
  copies*: every version you hold, how many are out on loan, who has them, and
  the place to lend them and mark them back.
- A decklist's run now shows each opponent's leader card, not only its name.

### Fixed

- Reading the site in a language other than English, special printings -
  Prestige, Showcase, Hyperspace - showed the plain copy's artwork and rarity.
  Artwork and rarity belong to the printing, not to the card.
- The count on a card counted one printing rather than the version, so somebody
  holding two foils was told they had none.
- The number of copies was written over the artwork, where it was often
  unreadable; it now sits in the row with the set and the price.
- A base with no aspect - Lake Country is the only one printed - was read as
  unresolved by the standings, which grouped it under the name the tournament
  wrote rather than the catalog's. One deck appeared under two names depending
  on the page, and in a non-English list as two different archetypes.
- Leader and base were separated by three different marks depending on the page.

## [1.2.0] - 2026-09-02

### Added

- Guest access: come in from the login page without signing up and see
  everything. Saving anything needs an account, and the app says so rather than
  simply not working.
- A Sign-ins section for administrators: how many people come in each day and
  through which door. All that is kept is when and how - no IP address.

- Cards are shown in the language you picked: subtitle, traits, arenas, rarity,
  set name and artwork, in English, Italian, French, German and Spanish. A first
  visit takes the language from the browser and falls back to English. A card
  nobody has translated yet stays English on its own.
- The collection lives in the Catalog: every card shows **how many you have**
  without opening anything, and opening it picks the printing - Standard,
  Hyperspace Foil, Showcase, Weekly Play - and sets the count with `+1` and
  `-1`. The colour runs from red at none to a filled green playset. The
  Collection page stays as the ledger of everything you own.
- Loans: who has which copies of yours and how many, and when they come back.
  Lend to a member - picked by name, so it shows on their page too - or to
  anyone else by writing their name, because not everyone wants an account.
- Decklists registered in a language other than English now attach themselves
  to the catalog: the translated spelling is recognised, so those cards stop
  landing on the unresolved page to be named by hand.

### Fixed

- The version list ordered by date and then by insertion order, so two releases
  on the same day came out back to front.

- Card names read from tournaments were never re-attached to the catalog after
  an import: the comparison put a normalised key against a raw name, which can
  never match. It is why the unresolved list only ever grew.
- A list registered without a name arrives from melee as the word "Decklist",
  and that word was read as a leader - it was the most played leader on the
  site, across hundreds of decks that do not exist. It now counts as a missing
  deck, which is what it is.
- Lists broken at the source, where melee does not separate leader, base and
  deck, produced an entry with an arbitrary leader and no cards. They are now
  read as no list at all.
- Names carrying a collector number (`135/257 Dark Maul, Se Venge Enfin`)
  reached nothing in the catalog. The same for a full citation
  (`SOR•FR - 072/252 - U - Retranché`).
- The page that dispatches a job showed the job's name, its fields and their
  explanations in English whatever language the site was being read in.

## [1.1.1] - 2026-09-02

### Fixed

- The what's-new panel opened in the top-left corner, over the menu, instead of
  in the middle of the screen. Same fix for the confirmation panels.
- Release announcements on Discord went out in Italian only. Every version is now
  posted in both languages, one under the other.
- The dates in the Period filter were written raw, `2025-07-13`, rather than the
  way every other date on the site is written, `13/07/2025`.

## [1.1.0] - 2026-09-01

### Added

- A decklist page now shows the run: round by round, who was across the table
  and with what, how it ended and on what score. The opponent's name opens their
  list.

### Fixed

- Cad Bane's suspension was recorded on the day it was announced rather than the
  day it took effect, which cut the Period filter a week too early.

## [1.0.0] - 2026-09-01

### Added

- Public sign-up: anyone can create an account from the site, no invitation
  needed. The address is confirmed by a link sent by mail before the first login.
- Every release's notes appear on entry, once per version, and stay readable from
  the What's new page.
- The version in use is printed at the foot of every page and links to its notes.
- A community Discord, for reporting bugs and asking for features.
