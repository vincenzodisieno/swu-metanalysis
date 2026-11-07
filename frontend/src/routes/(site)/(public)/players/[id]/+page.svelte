<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { deckLabel, formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createCareerListQuery, tournamentFilters } from '$lib/facets.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { untrack } from 'svelte';
	import { createServerSeed } from '$lib/ssr';
	import type { PageProps } from './$types';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';

	type Player = Registry['players.players.show']['types']['response']['data'];
	type Insights = Registry['players.players.insights']['types']['response']['data'];

	let { data }: PageProps = $props();

	const id = Number(page.params.id);

	/* See the meta page: the server answered the address's own question, and the
	 * initial value is exactly what is wanted from `data` here. */
	const server = untrack(() => data);

	let player = $state<Player | null>(server.player);
	let loadError = $state(false);

	const seed = createServerSeed(server.player === null ? null : server.q);

	/** Below this a set's win rate is a coin flip with a decimal point. */
	const MIN_GAMES = 10;

	/**
	 * A player page is a career page: it starts unscoped and stays out of the
	 * stored scope entirely.
	 *
	 * The sticky set/format scope the data tables share would hide most of what
	 * someone opens a player for - the events they played before the current
	 * set - and narrowing here would write that choice back onto every other
	 * page. The bar is still offered, as filters this page alone owns.
	 */
	const query = createCareerListQuery();

	const filters = $derived(tournamentFilters(query));

	/* '2025-05' is a key, not a date: the reader gets the month named in their
	   own language, and the year because a career crosses more than one. */
	function monthLabel(month: string): string {
		const [year, index] = month.split('-').map(Number);
		return new Intl.DateTimeFormat(getLocale(), { month: 'short', year: 'numeric' }).format(
			new Date(year, index - 1, 1)
		);
	}

	/** Wherever an archetype is named, it is a way into the page that ranks it. */
	function archetypeHref(deck: { leader: string | null; base: string | null }): string | null {
		if (!deck.leader || !deck.base) return null;
		return archetypePath(deck.leader, deck.base);
	}

	/**
	 * The career cut by set, because a career total mixes games that were not
	 * the same game.
	 *
	 * A player who went from 45% to 62% when the set rotated reads identically
	 * to one who has been level at 53% the whole time, and the single figure at
	 * the top of this page is the one that hides it. Grouped here rather than in
	 * SQL: the rows are already loaded, and one player's events are tens of rows,
	 * not thousands.
	 */
	/** What an entry's leader says when the import could not resolve one. */
	const UNRESOLVED = 'Unknown';

	const bySet = $derived.by(() => {
		type SetRow = {
			set: string;
			tournaments: number;
			wins: number;
			games: number;
			best: number | null;
			/** What they were playing at their best finish in that set. */
			bestDeck: string | null;
		};
		// Plain objects rather than Maps: set codes are non-numeric keys, so
		// insertion order holds, and the tournaments arrive newest first - which
		// is already the order to show the sets in.
		const rows: Record<string, SetRow> = {};

		for (const t of player?.tournaments ?? []) {
			const row = (rows[t.set] ??= {
				set: t.set,
				tournaments: 0,
				wins: 0,
				games: 0,
				best: null,
				bestDeck: null
			});
			row.tournaments += 1;
			row.wins += t.wins;
			row.games += t.wins + t.losses + t.draws;

			/*
			 * The deck that got the best finish, recorded with the finish itself.
			 *
			 * It used to be whichever deck the player had brought most often in
			 * that set, which answered a question nobody had asked and let
			 * `Unknown` win the column outright wherever unresolved lists were the
			 * majority - a player with three limited events and two constructed
			 * ones read as playing Unknown. Beside a column headed "best finish",
			 * the deck that is worth naming is the one that got it.
			 */
			if (t.placement !== null && (row.best === null || t.placement < row.best)) {
				row.best = t.placement;
				row.bestDeck = t.leader && t.leader !== UNRESOLVED ? t.leader : null;
			}
		}

		return Object.values(rows).map((row) => ({
			set: row.set,
			tournaments: row.tournaments,
			games: row.games,
			winPercentage: row.games > 0 ? (row.wins / row.games) * 100 : null,
			best: row.best,
			bestDeck: row.bestDeck
		}));
	});

	/**
	 * What they play and how it goes, asked after the page is drawn.
	 *
	 * Four aggregates over every match somebody has ever played; the record and
	 * the events are what the page is opened for, and they are already here. A
	 * failure costs these four boxes and nothing else.
	 */
	let insights = $state<Insights | null>(null);

	$effect(() => {
		const q = query.param;
		let current = true;

		void api
			.request('players.players.insights', { params: { id }, query: { q } })
			.safe()
			.then(([result, error]) => {
				if (current && !error) insights = result.data;
			});

		return () => {
			current = false;
		};
	});

	/** How many rows of each box are worth showing; the rest are counted. */
	const INSIGHT_ROWS = 6;

	$effect(() => {
		cardArtState.load();
		// Skipped while the server's answer still stands; see createServerSeed.
		if (seed.covers(query.param)) return;
		api
			.request('players.players.show', { params: { id }, query: { q: query.param } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = true;
					return;
				}
				loadError = false;
				player = result.data;
			});
	});
</script>

{#snippet insightBox(title: string, hint: string, rows: number, body: import('svelte').Snippet)}
	<!-- min-w-0 on the card itself: a grid item's minimum is its content, so one
		 row whose right-hand side refuses to shrink widens the whole column past
		 the track - and on a phone, past the screen. -->
	<Card class="min-w-0">
		<div class="flex min-w-0 flex-col gap-2">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-sm font-medium">{title}</h2>
				<span class="max-w-72 text-xs text-muted-foreground">{hint}</span>
			</div>
			{#if rows === 0}
				<p class="text-sm text-muted-foreground">{m.players_insights_empty()}</p>
			{:else}
				{@render body()}
			{/if}
		</div>
	</Card>
{/snippet}

<!-- One row shape for the three lists that name something and score it: the
	 archetypes played, the archetypes faced, and the people faced. -->
{#snippet insightRow(
	label: string,
	href: string | null,
	aspect: string | null,
	detail: string,
	percent: number,
	leader: string | null = null,
	avatar: { name: string; src: string | null } | null = null
)}
	<li class="flex min-w-0 items-center gap-2 py-1.5 text-sm">
		<!-- A deck is recognised by its leader faster than it is read, and a person
			 by their face: these lists are scanned, not studied. -->
		{#if leader}
			<CardImage name={leader} type="Leader" class="h-10 w-15 shrink-0 rounded bg-muted" />
		{:else if avatar}
			<PlayerAvatar name={avatar.name} src={avatar.src} />
		{/if}
		<!-- Name over detail rather than beside it: side by side, two texts that both
			 want the row's width leave the name with none of it, and a percentage with
			 no card named beside it says nothing. -->
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			<span class="flex min-w-0 items-center gap-1.5">
				{#if aspect}
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(aspect)}"></span>
				{/if}
				{#if href}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the helpers resolve their own routes -->
					<a {href} class="min-w-0 truncate hover:underline" title={label}>{label}</a>
				{:else}
					<span class="min-w-0 truncate" title={label}>{label}</span>
				{/if}
			</span>
			<span class="min-w-0 truncate text-xs text-muted-foreground tabular-nums" title={detail}>
				{detail}
			</span>
		</span>
		<span class="w-12 shrink-0 text-right text-sm font-semibold tabular-nums">{percent}%</span>
	</li>
{/snippet}

{#snippet more(total: number)}
	{#if total > INSIGHT_ROWS}
		<li class="py-1 text-xs text-muted-foreground">
			{m.players_insights_more({ count: total - INSIGHT_ROWS })}
		</li>
	{/if}
{/snippet}

{#snippet playsRows()}
	<ul class="flex flex-col divide-y divide-border/60">
		{#each insights?.archetypes.slice(0, INSIGHT_ROWS) ?? [] as row (`${row.leader}|${row.base}`)}
			{@render insightRow(
				deckLabel(row.leader, row.base),
				archetypeHref(row),
				row.aspect,
				`${m.players_insights_entries({ count: row.entries })}${row.best === null ? '' : ` · ${m.players_insights_best({ rank: row.best })}`}`,
				row.winPercentage,
				row.leader
			)}
		{/each}
		{@render more(insights?.archetypes.length ?? 0)}
	</ul>
{/snippet}

{#snippet matchupRows()}
	<ul class="flex flex-col divide-y divide-border/60">
		{#each insights?.matchups.slice(0, INSIGHT_ROWS) ?? [] as row (`${row.leader}|${row.base}`)}
			{@render insightRow(
				deckLabel(row.leader, row.base),
				archetypeHref(row),
				row.aspect,
				m.players_insights_matches({ count: row.matches }),
				row.winPercentage,
				row.leader
			)}
		{/each}
		{@render more(insights?.matchups.length ?? 0)}
	</ul>
{/snippet}

{#snippet opponentRows()}
	<ul class="flex flex-col divide-y divide-border/60">
		{#each insights?.opponents.slice(0, INSIGHT_ROWS) ?? [] as row (row.id)}
			{@render insightRow(
				row.name,
				resolve('/(site)/(public)/players/[id]', { id: String(row.id) }),
				null,
				m.players_insights_matches({ count: row.matches }),
				row.winPercentage,
				null,
				{ name: row.name, src: row.profileImageUrl }
			)}
		{/each}
		{@render more(insights?.opponents.length ?? 0)}
	</ul>
{/snippet}

<!-- The months as bars rather than as a list of percentages: a career is read
	 for its shape, and twelve numbers in a column do not have one. Newest last,
	 the way time is drawn. -->
{#snippet trendRows()}
	<ul class="flex flex-col gap-1">
		{#each (insights?.trend ?? []).slice(-12) as row (row.month)}
			<li class="flex items-center gap-2 text-sm">
				<span class="w-20 shrink-0 text-xs whitespace-nowrap text-muted-foreground"
					>{monthLabel(row.month)}</span
				>
				<span class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
					<span
						class="block h-full rounded-full bg-primary"
						style="width: {Math.min(100, row.winPercentage)}%"
					></span>
				</span>
				<span class="w-10 shrink-0 text-right tabular-nums">{row.winPercentage}%</span>
				<span
					class="hidden w-20 shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums sm:inline"
				>
					{m.players_insights_matches({ count: row.matches })}
				</span>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet stat(label: string, value: string)}
	<div class="flex flex-col">
		<dt class="text-xs text-muted-foreground">{label}</dt>
		<dd class="text-lg font-semibold tabular-nums">{value}</dd>
	</div>
{/snippet}

<div class="mx-auto flex w-full max-w-6xl flex-col gap-6">
	<PageTitle
		title={m.players_detail_title()}
		back={resolve('/players')}
		backLabel={m.players_back()}
	/>

	<FilterBar {filters} {query} />

	<MethodLinks
		topics={[
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'rules', label: m.method_topic_rules() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if player}
		<Card>
			<div class="flex flex-col gap-4">
				<div class="flex min-w-0 items-center gap-3">
					<!-- The avatar is a thumbnail of a photograph melee holds at full
						 size; opening it is the only way to see a face rather than a
						 48px circle. Where there is no photograph there is nothing to
						 open, and the initials stay as they were. -->
					{#if player.profileImageUrl}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- melee's own image URL, stored with the player; there is no app route to resolve -->
						<a
							href={player.profileImageUrl}
							target="_blank"
							rel="noreferrer noopener"
							class="shrink-0 rounded-full"
							aria-label={m.players_open_photo()}
						>
							<PlayerAvatar name={player.name} src={player.profileImageUrl} class="size-12" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{:else}
						<PlayerAvatar name={player.name} class="size-12" />
					{/if}
					<span class="truncate text-lg font-semibold">{player.name}</span>
				</div>
				<dl class="grid grid-cols-2 gap-4 sm:grid-cols-5">
					{@render stat(m.players_stat_tournaments(), String(player.stats.tournaments))}
					{@render stat(m.players_stat_games(), String(player.stats.games))}
					{@render stat(m.players_stat_win(), `${player.stats.gameWinPercentage.toFixed(1)}%`)}
					{@render stat(
						m.players_stat_best(),
						player.stats.bestPlacement === null ? '—' : `#${player.stats.bestPlacement}`
					)}
					{@render stat(m.players_stat_top8(), String(player.stats.top8))}
				</dl>
			</div>
		</Card>

		<!-- Only once there is more than one set to compare: with a single set this
			 says exactly what the block above it already says. -->
		{#if bySet.length > 1}
			<Card>
				<div class="flex flex-col gap-3">
					<h2 class="text-sm font-medium text-muted-foreground">{m.players_by_set_title()}</h2>
					<div class="overflow-x-auto">
						<table class="w-full text-left text-sm">
							<thead class="border-b border-border text-muted-foreground">
								<tr>
									<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4">
										{m.tournaments_column_set()}
									</th>
									<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4">
										{m.players_stat_tournaments()}
									</th>
									<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4">
										{m.players_stat_win()}
									</th>
									<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4">
										{m.players_stat_best()}
									</th>
									<th class="hidden py-2 font-medium sm:table-cell">
										{m.players_by_set_best_deck()}
									</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-border">
								{#each bySet as row (row.set)}
									<tr>
										<td class="py-2 pr-2 sm:pr-4"><code class="text-xs">{row.set}</code></td>
										<td class="py-2 pr-2 tabular-nums sm:pr-4">{row.tournaments}</td>
										<!-- Coloured only where there are enough games to read a rate off,
											 the same bar the players table applies to its own win rates. -->
										<td class="py-2 pr-2 tabular-nums sm:pr-4">
											<span
												class={row.winPercentage === null || row.games < MIN_GAMES
													? 'text-muted-foreground'
													: row.winPercentage >= 55
														? 'text-success'
														: row.winPercentage <= 45
															? 'text-destructive'
															: ''}
											>
												{row.winPercentage === null ? '—' : `${row.winPercentage.toFixed(1)}%`}
											</span>
										</td>
										<td class="py-2 pr-2 tabular-nums sm:pr-4">
											{row.best === null ? '—' : `#${row.best}`}
										</td>
										<td class="hidden py-2 sm:table-cell">
											<span class="block max-w-56 truncate" title={row.bestDeck ?? undefined}>
												{row.bestDeck ?? '—'}
											</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>
			</Card>
		{/if}

		<!-- The two questions a profile is opened for, and that the record alone
			 cannot answer: what they play, and how it has gone. Loaded after the
			 page is drawn, so the events are never waiting on four aggregates. -->
		{#if insights}
			<!-- items-start: a box with three rows should not be stretched to the
				 height of one with six, which is where the white space came from. -->
			<div class="grid items-start gap-4 lg:grid-cols-2">
				{@render insightBox(
					m.players_plays_title(),
					m.players_plays_hint(),
					insights.archetypes.length,
					playsRows
				)}
				{@render insightBox(
					m.players_trend_title(),
					m.players_trend_hint(),
					insights.trend.length,
					trendRows
				)}
				{@render insightBox(
					m.players_matchups_title(),
					m.players_matchups_hint(),
					insights.matchups.length,
					matchupRows
				)}
				{@render insightBox(
					m.players_opponents_title(),
					m.players_opponents_hint(),
					insights.opponents.length,
					opponentRows
				)}
			</div>
		{/if}

		<Card>
			{#if player.tournaments.length > 0}
				<div class="overflow-x-auto">
					<table class="w-full text-left text-sm">
						<thead class="border-b border-border text-muted-foreground">
							<tr>
								<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4">
									{m.tournaments_column_date()}
								</th>
								<!-- What the event was, as three columns on a screen with room for
									 them and as one line under the date on a phone, where those three
									 pushed the deck and the record off the side of the table. -->
								<th class="hidden py-2 pr-2 font-medium whitespace-nowrap sm:table-cell sm:pr-4">
									{m.tournaments_column_type()}
								</th>
								<th class="hidden py-2 pr-2 font-medium whitespace-nowrap sm:table-cell sm:pr-4">
									{m.tournaments_column_format()}
								</th>
								<th class="hidden py-2 pr-2 font-medium whitespace-nowrap sm:table-cell sm:pr-4">
									{m.tournaments_column_set()}
								</th>
								<th class="py-2 pr-2 font-medium sm:pr-4">{m.players_column_deck()}</th>
								<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4"
									>{m.players_placement()}</th
								>
								<th class="hidden py-2 pr-2 font-medium whitespace-nowrap sm:table-cell sm:pr-4">
									{m.players_record()}
								</th>
								<th class="py-2 font-medium"></th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border">
							{#each player.tournaments as t (t.id)}
								<tr>
									<td class="py-2 pr-2 align-middle sm:pr-4">
										<div class="flex flex-col gap-1 leading-tight">
											<span class="whitespace-nowrap">
												{formatDate(typeof t.date === 'string' ? t.date : null)}
											</span>
											<span class="flex flex-wrap items-center gap-1.5 sm:hidden">
												<FormatBadge format={t.format} />
												<code class="text-xs text-muted-foreground">{t.set}</code>
											</span>
											<span class="max-w-28 truncate text-xs text-muted-foreground sm:hidden">
												{t.type}
											</span>
										</div>
									</td>
									<td class="hidden py-2 pr-2 align-middle sm:table-cell sm:pr-4">
										<span class="block max-w-40 truncate" title={t.type}>{t.type}</span>
									</td>
									<td class="hidden py-2 pr-2 align-middle sm:table-cell sm:pr-4"
										><FormatBadge format={t.format} /></td
									>
									<td class="hidden py-2 pr-2 align-middle sm:table-cell sm:pr-4">
										<code class="text-xs">{t.set}</code>
									</td>
									<!-- The deck brought to that event, which is the thing you came to
										 this page to find out. min-w-0 down the flex chain: without it the
										 leader name pushed past the column and over the placement cell
										 next to it instead of truncating. -->
									<td class="min-w-0 py-2 pr-2 align-middle sm:pr-4">
										{#if t.leader}
											<div class="flex min-w-0 items-center gap-2">
												<CardImage
													name={t.leader}
													type="Leader"
													class="h-9 w-12 shrink-0 bg-muted sm:h-12 sm:w-16"
												/>
												<div class="flex min-w-0 flex-col leading-tight">
													{#if t.entryId}
														<a
															class="block max-w-24 truncate text-primary hover:underline sm:max-w-40"
															href={resolve('/(site)/(public)/entries/[id]', {
																id: String(t.entryId)
															})}
															title={t.leader}
														>
															{t.leader}
														</a>
													{:else}
														<span class="block max-w-24 truncate sm:max-w-40" title={t.leader}>
															{t.leader}
														</span>
													{/if}
													<!-- The leader above opens the list that was registered; the base
														 line opens the archetype the two of them make, which is the
														 other question this row raises. -->
													{#snippet baseLine()}
														<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(t.aspect)}"
														></span>
														<span class="max-w-24 truncate sm:max-w-32" title={t.base ?? undefined}>
															{t.base ?? '—'}
														</span>
													{/snippet}
													{#if archetypeHref(t)}
														<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypeHref() resolves the route and appends the pair as a query string -->
														<a
															href={archetypeHref(t)}
															class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground hover:underline"
														>
															{@render baseLine()}
														</a>
														<!-- eslint-enable svelte/no-navigation-without-resolve -->
													{:else}
														<span
															class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
														>
															{@render baseLine()}
														</span>
													{/if}
												</div>
											</div>
										{:else}
											<span class="text-muted-foreground">—</span>
										{/if}
									</td>
									<!-- Three numbers that mean three different things; colouring them
										 saves reading the header to remember which is which. -->
									{#snippet record()}
										<span class="whitespace-nowrap tabular-nums">
											<span class="text-success">{t.wins}</span><span class="text-muted-foreground"
												>-</span
											><span class="text-destructive">{t.losses}</span><span
												class="text-muted-foreground">-{t.draws}</span
											>
										</span>
									{/snippet}
									<!-- The field size travels with the placement: 12th is a good day
										 in a room of 200 and a bad one in a room of 14, and the number
										 on its own cannot say which. -->
									<td class="py-2 pr-2 align-middle sm:pr-4">
										<div class="flex flex-col gap-1 leading-tight">
											{#if t.finished}
												<span class="whitespace-nowrap tabular-nums">
													{t.placement ?? '—'}<span class="text-xs text-muted-foreground"
														>/{t.players}</span
													>
												</span>
											{:else}
												<InProgress class="text-xs whitespace-nowrap" />
											{/if}
											<span class="text-xs sm:hidden">{@render record()}</span>
										</div>
									</td>
									<td class="hidden py-2 pr-2 align-middle sm:table-cell sm:pr-4"
										>{@render record()}</td
									>
									<td class="py-2 text-right align-middle">
										<a
											class="inline-flex items-center gap-1 text-primary hover:underline"
											href={resolve('/(site)/(public)/tournaments/[id]', { id: String(t.id) })}
											aria-label={m.common_view()}
										>
											<span class="hidden sm:inline">{m.common_view()}</span>
											<ChevronRight class="size-3.5 shrink-0" aria-hidden="true" />
										</a>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{/if}
		</Card>
	{:else}
		<!-- The header card and a table of events, at the size they are about to
			 be: this page is two fetches deep, so the wait is long enough that an
			 empty screen reads as an error. -->
		<Card>
			<div class="flex flex-col gap-4">
				<div class="flex items-center gap-3">
					<Skeleton class="size-12 shrink-0" rounded="full" />
					<Skeleton class="h-5 w-48" />
				</div>
				<div class="grid grid-cols-2 gap-4 sm:grid-cols-5">
					{#each { length: 5 }, stat (stat)}
						<div class="flex flex-col gap-1.5">
							<Skeleton class="h-2.5 w-2/3" />
							<Skeleton class="h-5 w-1/2" />
						</div>
					{/each}
				</div>
			</div>
		</Card>
		<Card>
			<div class="flex flex-col gap-3">
				{#each { length: 8 }, row (row)}
					<div class="flex items-center gap-3">
						<Skeleton class="h-9 w-12 shrink-0 sm:h-12 sm:w-16" rounded="md" />
						<Skeleton class="h-3.5 flex-1" />
						<Skeleton class="h-3.5 w-12 shrink-0" />
					</div>
				{/each}
			</div>
		</Card>
	{/if}
</div>
