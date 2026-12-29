import { error } from '@sveltejs/kit';
import { apiGet, defaultQuery, optionsFrom } from '$lib/server/api';
import { cached, png, renderOgImage, store, type OgCard } from '$lib/server/og';
import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import { deckLabel, formatCount, formatDate } from '$lib/utils';
import { sameArchetype } from '$lib/archetype';
import type { WeeklyReport } from '$lib/server/weekly';
import { decodeList } from '$shared/list_code';
import type { Registry } from '$api-registry/schema';
import type { RequestHandler } from './$types';
import { percent } from '$lib/figures';

type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];
type Entry = Registry['entries.entries.show']['types']['response']['data'];
type Player = Registry['players.players.show']['types']['response']['data'];
type Organizer = Registry['organizers.organizers.show']['types']['response']['data'];
type Season = Registry['organizers.organizers.season']['types']['response']['data'];
type Analysis = Registry['decks.decks.analyze']['types']['response']['data'];
type YearOverview = Registry['players.players.overview']['types']['response']['data'];
type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

/**
 * The picture a chat window shows under a shared link.
 *
 * One address per thing rather than one per page, because the picture describes
 * the thing: `/it/tournaments/12` and `/tournaments/12` are two pages of one
 * event, and the only difference between their cards is which language the
 * labels are in - which is what the `lang` parameter carries.
 */
const KINDS = [
	'tournament',
	'entry',
	'player',
	'archetype',
	'week',
	'organizer',
	'list',
	'year',
	'site'
] as const;
type Kind = (typeof KINDS)[number];

const isKind = (value: string): value is Kind => (KINDS as readonly string[]).includes(value);

export const GET: RequestHandler = async (event) => {
	const { kind, id } = event.params;
	if (!isKind(kind)) error(404, 'Not found');

	/*
	 * The locale is part of the key because it is part of the picture: the labels
	 * are written in it. It comes off the address rather than off a parameter -
	 * `/it/og/…` is the Italian card - which is also what makes the messages
	 * below resolve in the right language without being told.
	 */
	const key = `${kind}/${id}/${getLocale()}`;
	const hit = cached(key);
	if (hit) return png(hit);

	const options = optionsFrom(event);
	const siteName = m.app_name();
	let card: OgCard | null = null;

	if (kind === 'site') {
		if (id === 'home') {
			card = {
				eyebrow: m.og_site_eyebrow(),
				title: m.seo_home_title(),
				subtitle: m.seo_home_description(),
				siteName
			};
		}
	} else if (kind === 'year') {
		const everybody = await apiGet<YearOverview>(`players/years/${id}`, options);
		if (everybody) {
			card = {
				eyebrow: m.og_site_eyebrow(),
				title: m.year_landing_title({ year: id }),
				subtitle: m.year_home({ year: id }),
				stats: [
					{ label: m.year_landing_players(), value: formatCount(everybody.players) },
					{ label: m.year_landing_events(), value: formatCount(everybody.events) },
					{ label: m.year_landing_matches(), value: formatCount(everybody.matches) }
				],
				siteName
			};
		}
	} else if (kind === 'tournament') {
		const row = await apiGet<Tournament>(`tournaments/${id}`, options);
		if (row) {
			const place = [row.location, row.country]
				.filter(Boolean)
				.filter((value, index, all) => index === 0 || !all[0]?.endsWith(value!))
				.join(', ');
			card = {
				eyebrow: row.type,
				title: place || row.type,
				subtitle: row.date ? formatDate(row.date) : null,
				stats: [
					{ label: m.tournaments_column_players(), value: String(row.players ?? '—') },
					{ label: m.filter_format(), value: row.format ?? '—' },
					{ label: m.filter_set(), value: row.set ?? '—' }
				],
				siteName
			};
		}
	} else if (kind === 'entry') {
		const row = await apiGet<Entry>(`entries/${id}`, options);
		if (row) {
			card = {
				eyebrow: m.deck_title(),
				title: deckLabel(row.leader, row.base),
				subtitle: `${row.playerName} · ${row.tournament.name}`,
				stats: [
					{ label: m.decklists_column_rank(), value: row.rank ? `#${row.rank}` : '—' },
					{
						label: m.players_record(),
						value: row.record
							? m.matchups_record({
									wins: row.record.wins,
									losses: row.record.losses,
									draws: row.record.draws
								})
							: '—'
					}
				],
				siteName
			};
		}
	} else if (kind === 'archetype') {
		/*
		 * The id is the two slugs the page's own address carries, joined. A slug
		 * collapses every run of punctuation to one dash, so a double dash can
		 * only be the join and never part of a name.
		 */
		const [leaderSlug, baseSlug] = id.split('--');
		const standings = await apiGet<DeckScore[]>('meta/deck-scores', options);
		const deck = standings?.find((row) => sameArchetype(row, leaderSlug ?? '', baseSlug ?? ''));
		if (deck) {
			card = {
				eyebrow: m.archetype_eyebrow(),
				title: deckLabel(deck.leader, deck.base),
				subtitle: null,
				stats: [
					{ label: m.meta_win_rate(), value: percent(deck.winPercentage) },
					{ label: m.meta_relevance(), value: percent(deck.metaRelevance) },
					{ label: m.meta_matches(), value: String(deck.totalMatches) }
				],
				siteName
			};
		}
	} else if (kind === 'week') {
		/*
		 * The id is the week's Monday, which is what its address carries. The card
		 * is named after the Saturday, because that is what a reader calls the
		 * weekend it is about.
		 */
		const report = await apiGet<WeeklyReport>('weeks/report', { ...options, query: { week: id } });
		if (report) {
			card = {
				eyebrow: m.weekly_title(),
				title: m.weekly_week_of({ weekend: report.week.weekend }),
				subtitle:
					report.archetypes[0] != null
						? deckLabel(report.archetypes[0].leader, report.archetypes[0].base)
						: null,
				stats: [
					{ label: m.weekly_events(), value: String(report.totals.tournaments) },
					{ label: m.weekly_entries(), value: String(report.totals.entries) },
					{ label: m.meta_matches(), value: String(report.totals.matches) }
				],
				siteName
			};
		}
	} else if (kind === 'organizer') {
		const organizer = await apiGet<Organizer>(`organizers/${id}`, options);
		const season = await apiGet<Season>(`organizers/${id}/season`, options);
		if (organizer && season) {
			const podium = season.standings
				.slice(0, 3)
				.map((row, index) => `${index + 1}. ${row.name} (${row.points})`);
			card = {
				eyebrow: [m.season_title(), season.set].filter(Boolean).join(' · '),
				title: organizer.name,
				subtitle: podium.join(' · ') || null,
				siteName
			};
		}
	} else if (kind === 'list') {
		const list = decodeList(id);
		const analysis =
			list &&
			(await apiGet<Analysis>('decks/analyze', {
				...options,
				body: { source: JSON.stringify(list), q: await defaultQuery(event.url, options) }
			}));
		if (analysis) card = listCard(analysis, siteName);
	} else {
		const row = await apiGet<Player>(`players/${id}`, options);
		if (row) {
			card = {
				eyebrow: m.players_detail_title(),
				title: row.name,
				subtitle: null,
				stats: [
					{ label: m.players_stat_tournaments(), value: String(row.stats?.tournaments ?? '—') },
					{ label: m.players_stat_top8(), value: String(row.stats?.top8 ?? '—') },
					{
						label: m.players_stat_best(),
						value: row.stats?.bestPlacement ? `#${row.stats.bestPlacement}` : '—'
					}
				],
				siteName
			};
		}
	}

	if (!card) error(404, 'Not found');

	return png(store(key, await renderOgImage(card)));
};

/** The verdict in three figures; the deck alone where there is no meta to judge it by. */
function listCard({ archetype, leader, base, verdict }: Analysis, siteName: string): OgCard {
	const plain = (name: string | undefined) => (name ?? '').replace(' | ', ', ');
	return {
		eyebrow: m.shared_list_eyebrow(),
		title: archetype
			? deckLabel(archetype.leader, archetype.base)
			: deckLabel(plain(leader?.name), plain(base?.name)),
		subtitle: null,
		stats: verdict
			? [
					{ label: m.verdict_figure_field(), value: percent(verdict.deck.metaWinPercentage) },
					{ label: m.verdict_figure_rank(), value: `#${verdict.deck.rank}` },
					{
						label: m.verdict_figure_pillars(),
						value: `${verdict.pillars.held}/${verdict.pillars.total}`
					}
				]
			: undefined,
		siteName
	};
}
