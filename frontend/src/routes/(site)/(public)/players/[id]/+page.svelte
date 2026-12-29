<script lang="ts">
	import { untrack } from 'svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { archetypePath } from '$lib/archetype';
	import { cardArtState } from '$lib/cards.svelte';
	import { localDate } from '$lib/chart';
	import { createCareerListQuery, tournamentFilters } from '$lib/facets.svelte';
	import { missionsState } from '$lib/missions.svelte';
	import { yearToTell } from '$lib/player-year';
	import { recordsBySet } from '$lib/players';
	import { createServerSeed } from '$lib/ssr';
	import { formatCount } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import PlayerActions from '$lib/components/following/PlayerActions.svelte';
	import PlayerEvents from '$lib/components/players/PlayerEvents.svelte';
	import ScoredRows, { rateTone, type ScoredRow } from '$lib/components/players/ScoredRows.svelte';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';
	import { percent } from '$lib/figures';

	type Player = Registry['players.players.show']['types']['response']['data'];
	type Insights = Registry['players.players.insights']['types']['response']['data'];

	let { data }: PageProps = $props();

	/* Followed, not read once: an opponent's link opens this same page on somebody else. */
	const id = $derived(data.player.id);
	const name = $derived(data.player.name);
	/* The server's answer, until a filter asks for another. */
	let player = $derived<Player>(data.player);
	let insights = $state.raw<Insights | null>(null);
	let loadError = $state(false);
	const seed = createServerSeed(untrack(() => data.q));

	$effect(() => {
		missionsState.openedPlayer({ id, name });
		insights = null;
	});

	/**
	 * A career page: it starts unscoped and stays out of the stored scope. The sticky
	 * set and format would hide most of what somebody opens a player for, and narrowing
	 * here would write that choice back onto every other page.
	 */
	const query = createCareerListQuery();
	const filters = $derived(tournamentFilters(query));

	$effect(() => {
		const asked: Question = { id, q: query.param };
		cardArtState.load();
		untrack(() => {
			void loadInsights(asked);
			if (!seed.covers(asked.q)) void loadPlayer(asked);
		});
	});

	type Question = { id: number; q: string };
	const isStillAsked = (asked: Question) => asked.id === id && asked.q === query.param;

	async function loadPlayer(asked: Question) {
		const { id, q } = asked;
		const [result, error] = await api
			.request('players.players.show', { params: { id }, query: { q } })
			.safe();
		if (!isStillAsked(asked)) return;
		loadError = Boolean(error);
		if (!error) player = result.data;
	}

	/** Four aggregates over every match somebody ever played: asked once the page is drawn. */
	async function loadInsights(asked: Question) {
		const { id, q } = asked;
		const [result, error] = await api
			.request('players.players.insights', { params: { id }, query: { q } })
			.safe();
		if (isStillAsked(asked) && !error) insights = result.data;
	}

	const bySet = $derived(recordsBySet(player.tournaments));
	const recordOf = ({ wins, losses, draws }: Player['stats']) =>
		draws > 0 ? `${wins}-${losses}-${draws}` : `${wins}-${losses}`;
	const titles = $derived(player.tournaments.filter((event) => event.placement === 1).length);

	/** The year worth looking back at now, if they played in it. */
	const playedYear = $derived.by(() => {
		const year = yearToTell();
		const played = data.player.tournaments.some(({ date }) => date?.startsWith(String(year)));
		return played ? year : null;
	});

	/** Below this a set's win rate is a coin flip with a decimal point. */
	const MIN_GAMES = 20;
	const setTone = (win: number | null, games: number) => {
		if (win === null || games < MIN_GAMES) return 'text-muted-foreground';
		return rateTone(win);
	};

	const plays = $derived<ScoredRow[] | null>(
		insights &&
			insights.archetypes.map((row) => ({
				key: `${row.leader}|${row.base}`,
				href: archetypePath(row.leader, row.base),
				deck: { leader: row.leader, base: row.base, aspect: row.aspect },
				detail: m.players_insights_entries({ count: row.entries }),
				percent: row.winPercentage
			}))
	);
	const faced = $derived<ScoredRow[] | null>(
		insights &&
			insights.matchups.map((row) => ({
				key: `${row.leader}|${row.base}`,
				href: archetypePath(row.leader, row.base),
				deck: { leader: row.leader, base: row.base, aspect: row.aspect },
				detail: m.players_insights_matches({ count: row.matches }),
				percent: row.winPercentage
			}))
	);
	const opponents = $derived<ScoredRow[] | null>(
		insights &&
			insights.opponents.map((row) => ({
				key: String(row.id),
				href: resolve('/(site)/(public)/players/[id]', { id: String(row.id) }),
				player: { name: row.name, src: row.profileImageUrl },
				detail: m.players_insights_matches({ count: row.matches }),
				percent: row.winPercentage
			}))
	);

	/** '2025-05' is a key, not a date: named in the reader's language, year included. */
	function monthLabel(iso: string): string {
		const date = localDate(iso);
		if (!date) return iso;
		return new Intl.DateTimeFormat(getLocale(), { month: 'short', year: '2-digit' }).format(date);
	}
	const trend = $derived(insights?.trend ?? []);
</script>

{#snippet figure(label: string, value: string)}
	<div class="flex min-w-0 flex-col">
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<!-- One line whatever the career: a third of a phone holds 24px figures, not 355-169-30. -->
		<dd
			class="font-display text-2xl leading-7 font-semibold whitespace-nowrap tabular-nums max-sm:tracking-tight {value.length >
			8
				? 'max-sm:text-xl max-sm:leading-7'
				: ''}"
		>
			{value}
		</dd>
	</div>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle
		title={player.name}
		back={resolve('/players')}
		backLabel={m.players_back()}
		help={[
			{ label: m.players_stat_win(), note: m.players_help_win(), topic: 'rules' },
			{ label: m.players_trend_title(), note: m.players_help_trend(), topic: 'sample' }
		]}
	>
		{#snippet leading()}
			{#if player.profileImageUrl}
				<!-- The picture is a thumbnail of a photograph melee holds at full size, and
					 opening it is the only way to see a face. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -- melee's own image URL, stored with the player; there is no app route to resolve -->
				<a
					href={player.profileImageUrl}
					target="_blank"
					rel="noreferrer noopener"
					class="mr-1 shrink-0 rounded-full"
					aria-label={m.players_open_photo()}
				>
					<PlayerAvatar name={player.name} src={player.profileImageUrl} class="size-12" />
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<PlayerAvatar name={player.name} class="mr-1 size-12" />
			{/if}
		{/snippet}
		{#snippet actions()}
			{#if playedYear}
				<Button
					size="sm"
					href={resolve('/(site)/(public)/players/[id]/[year=year]', {
						id: String(id),
						year: String(playedYear)
					})}
				>
					<Sparkles class="size-4" aria-hidden="true" />
					{m.year_player_open({ year: playedYear })}
				</Button>
			{/if}
			<PlayerActions playerId={id} />
		{/snippet}
	</PageTitle>

	<FilterBar {filters} {query} />

	{#if loadError}
		<StateMessage state="error" />
	{:else}
		<dl class="grid grid-cols-3 gap-x-5 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-10">
			{@render figure(m.players_stat_tournaments(), formatCount(player.stats.tournaments))}
			{@render figure(m.players_stat_titles(), String(titles))}
			{@render figure(m.players_stat_top8(), String(player.stats.top8))}
			{@render figure(m.players_stat_best(), String(player.stats.bestPlacement ?? '—'))}
			{@render figure(m.players_stat_record(), recordOf(player.stats))}
			{@render figure(m.players_stat_win(), percent(player.stats.winPercentage))}
		</dl>

		<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_25rem]">
			<div class="flex min-w-0 flex-col gap-6">
				{#if trend.length > 2}
					<section class="flex flex-col gap-2">
						<h2 class="font-display text-lg font-semibold">{m.players_trend_title()}</h2>
						<div class="rounded-lg border border-border bg-card p-3 sm:p-4">
							<TrendChart
								values={trend.map((row) => row.winPercentage)}
								labels={trend.map((row) => `${row.month}-01`)}
								format={(value) => percent(value, 0)}
								periodLabel={monthLabel}
								reference={50}
								wide
							/>
						</div>
					</section>
				{/if}
				<PlayerEvents events={player.tournaments} />
			</div>

			<div class="grid min-w-0 items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
				<ScoredRows title={m.players_plays_title()} rows={plays} />
				<!-- Only once there is more than one set to compare: with a single one this says
					 what the figures at the top already say. -->
				{#if bySet.length > 1}
					<section class="flex min-w-0 flex-col gap-2">
						<h2 class="font-display text-lg font-semibold">{m.players_by_set_title()}</h2>
						<div class="overflow-hidden rounded-lg border border-border bg-card">
							<div
								class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
							>
								<span class="flex-1">{m.tournaments_column_set()}</span>
								<span class="w-14 text-right">{m.players_stat_tournaments()}</span>
								<span class="w-20 text-right">{m.players_by_set_best()}</span>
								<span class="w-16 text-right">{m.players_by_set_win()}</span>
							</div>
							<ul class="divide-y divide-border/60">
								{#each bySet as row (row.set)}
									<li class="flex h-10 items-center gap-3 px-3 text-sm tabular-nums">
										<span class="flex-1 font-medium">{row.set}</span>
										<span class="w-14 text-right">{row.tournaments}</span>
										<span class="w-20 text-right">{row.best ?? '—'}</span>
										<span
											class="w-16 text-right font-semibold {setTone(row.winPercentage, row.games)}"
										>
											{row.winPercentage === null ? '—' : percent(row.winPercentage)}
										</span>
									</li>
								{/each}
							</ul>
						</div>
					</section>
				{/if}
				<ScoredRows title={m.players_matchups_title()} rows={faced} />
				<ScoredRows title={m.players_opponents_title()} rows={opponents} />
			</div>
		</div>
	{/if}
</div>
