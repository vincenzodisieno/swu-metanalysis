<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Users from '@lucide/svelte/icons/users';
	import { resolve } from '$lib/paths';
	import { cardArtState } from '$lib/cards.svelte';
	import { formatCount, formatDate } from '$lib/utils';
	import { m } from '$lib/paraglide/messages';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import RoundMatches from '$lib/components/tournaments/RoundMatches.svelte';
	import Standings from '$lib/components/tournaments/Standings.svelte';
	import TournamentBracket, {
		bracketRounds
	} from '$lib/components/tournaments/TournamentBracket.svelte';
	import TournamentCards from '$lib/components/tournaments/TournamentCards.svelte';
	import TournamentMeta from '$lib/components/tournaments/TournamentMeta.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const tournament = $derived(data.tournament);

	/**
	 * Which view is open, and which round inside it, live in the address: a link to the
	 * bracket opens the bracket, and coming back from a decklist lands where the reader was.
	 */
	let view = $derived(viewFrom(page.url.searchParams.get('view')));
	let roundId = $derived(page.url.searchParams.get('round'));

	/** An event without a bracket has no such view, whatever an old link says. */
	function viewFrom(asked: string | null): string {
		return views.some((candidate) => candidate.id === asked) ? String(asked) : 'standings';
	}

	function openView(next: string) {
		view = next;
		roundId = null;
		writeAddress();
	}

	function openRound(next: string) {
		roundId = next;
		writeAddress();
	}

	/** `replaceState` and not `goto`, which would load the whole event again. */
	function writeAddress() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- handed to replaceState and thrown away
		const url = new URL(page.url);
		url.search = '';
		if (view !== 'standings') url.searchParams.set('view', view);
		if (roundId) url.searchParams.set('round', roundId);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this very page
		replaceState(url, page.state);
	}

	/** Empty for an event that ended in swiss, whose bracket would be a blank page. */
	const bracket = $derived(bracketRounds(tournament.rounds ?? []));
	const rounds = $derived(tournament.rounds ?? []);

	const views = $derived([
		{ id: 'standings', label: m.tournament_view_standings() },
		{ id: 'meta', label: m.tournament_view_meta() },
		{ id: 'cards', label: m.tournament_tab_cards() },
		...(bracket.length > 0 ? [{ id: 'bracket', label: m.tournament_tab_bracket() }] : []),
		...(rounds.length > 0 ? [{ id: 'rounds', label: m.tournament_view_rounds() }] : [])
	]);

	$effect(() => {
		cardArtState.load();
	});
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
		<div class="flex min-w-0 flex-col gap-1.5">
			<PageTitle
				title={tournament.type}
				back={resolve('/tournaments')}
				backLabel={m.tournaments_back()}
			/>
			<p class="flex items-center gap-2 font-medium">
				<CountryFlag country={tournament.country} />
				{tournament.location || tournament.country}
			</p>
			<ul class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
				<li class="inline-flex items-center gap-1.5">
					<CalendarDays class="size-4" aria-hidden="true" />
					{formatDate(tournament.date)}
				</li>
				<li class="inline-flex items-center gap-1.5 tabular-nums">
					<Users class="size-4" aria-hidden="true" />
					{m.tournament_players({ count: formatCount(tournament.players) })}
				</li>
				<li><FormatBadge format={tournament.format} /></li>
				<li>{tournament.set}</li>
				{#if tournament.organizer}
					<li>
						<a
							class="text-primary hover:underline"
							href={resolve('/(site)/(public)/organizers/[id]', {
								id: String(tournament.organizer.id)
							})}
						>
							{tournament.organizer.name}
						</a>
					</li>
				{/if}
				<li>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- external melee.gg URL -->
					<a
						class="inline-flex items-center gap-1 text-primary hover:underline"
						href={tournament.meleeLink}
						target="_blank"
						rel="noreferrer"
					>
						melee.gg
						<ExternalLink class="size-3.5" aria-hidden="true" />
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			</ul>
			{#if tournament.structure}
				<p class="text-sm text-muted-foreground">{tournament.structure}</p>
			{/if}
		</div>

		{#if tournament.winner}
			<div
				class="flex shrink-0 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 md:min-w-72"
			>
				<Trophy class="size-5 shrink-0 text-warning" aria-hidden="true" />
				<div class="flex min-w-0 flex-col gap-1">
					<a
						class="truncate font-semibold hover:underline"
						href={resolve('/(site)/(public)/players/[id]', {
							id: String(tournament.winner.playerId)
						})}
					>
						{tournament.winner.playerName}
					</a>
					{#if tournament.winner.leader !== 'Unknown'}
						<DeckName
							leader={tournament.winner.leader}
							base={tournament.winner.base}
							aspect={tournament.winner.aspect}
							subtitle={false}
							size="sm"
						/>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<Segmented
		label={m.tournament_view_label()}
		segments={views}
		value={view}
		onchange={openView}
		class="self-start"
	/>

	{#if tournament.entries.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
			{m.tournament_no_standings()}
		</p>
	{:else if view === 'standings'}
		<Standings {tournament} />
	{:else if view === 'meta'}
		<TournamentMeta tournamentId={tournament.id} />
	{:else if view === 'cards'}
		<TournamentCards tournamentId={tournament.id} />
	{:else if view === 'bracket'}
		<TournamentBracket rounds={bracket} entries={tournament.entries} />
	{:else}
		<RoundMatches
			{rounds}
			entries={tournament.entries}
			bracketRounds={bracket.length}
			{roundId}
			onround={openRound}
		/>
	{/if}
</div>
