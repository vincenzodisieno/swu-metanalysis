import type { Component } from 'svelte';
import { archetypePath, leaderParts } from '$lib/archetype';
import { SECTION_ICONS } from '$lib/navigation';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import {
	favouriteDeck,
	favouritePlayer,
	type Habits,
	type MissionKey,
	type SeenDeck,
	type SeenPlayer
} from '$shared/missions';

export type MissionNote = {
	title: string;
	/** What it is good for, in one breath. */
	why: string;
	/** What to do once there, naming the buttons as the page does. */
	steps: string[];
	href: string;
	/** The icon of the page it leads to, so that it is recognised in the menu afterwards. */
	icon: Component;
	needsAccount?: boolean;
};

/** A mission in words, about the reader's own deck or player where there is one. */
export const missionNote = (key: MissionKey, habits: Habits): MissionNote =>
	NOTES[key]({ deck: favouriteDeck(habits), player: favouritePlayer(habits) });

type Favourites = { deck: SeenDeck | null; player: SeenPlayer | null };

const NOTES: Record<MissionKey, (favourites: Favourites) => MissionNote> = {
	claim: ({ player }) => {
		const press = m.missions_claim_press({ button: m.following_claim() });
		return {
			title: player ? m.missions_claim_named({ player: player.name }) : m.missions_claim(),
			why: m.missions_claim_why(),
			steps: player ? [press] : [m.missions_claim_find(), press],
			href: player
				? resolve('/(site)/(public)/players/[id]', { id: String(player.id) })
				: resolve('/players'),
			icon: SECTION_ICONS['/players'],
			needsAccount: true
		};
	},
	prepare: ({ deck }) => ({
		title: deck ? m.missions_prepare_named({ deck: nameOf(deck) }) : m.missions_prepare(),
		why: m.missions_prepare_why(),
		steps: [
			m.missions_prepare_change({ panel: m.prepare_field_title() }),
			m.missions_prepare_read()
		],
		href: deck ? `${resolve('/meta/prepare')}?${asParams(deck)}` : resolve('/meta/prepare'),
		icon: SECTION_ICONS['/meta/prepare']
	}),
	deck: () => ({
		title: m.missions_deck(),
		why: m.missions_deck_why(),
		steps: [
			m.missions_deck_open(),
			m.missions_deck_tabs({
				matchups: m.archetype_tab_matchups(),
				list: m.archetype_tab_list()
			})
		],
		href: resolve('/meta'),
		icon: SECTION_ICONS['/meta']
	}),
	check_list: () => ({
		title: m.missions_check(),
		why: m.missions_check_why(),
		steps: [m.missions_check_paste(), m.missions_check_press({ button: m.import_analyze() })],
		href: resolve('/lists/import'),
		icon: SECTION_ICONS['/lists/import']
	}),
	filter: () => ({
		title: m.missions_filter(),
		why: m.missions_filter_why(),
		steps: [m.missions_filter_open({ button: m.filters_more() }), m.missions_filter_pick()],
		href: resolve('/meta'),
		icon: SECTION_ICONS['/meta']
	}),
	follow: ({ deck }) => {
		const press = m.missions_follow_press({ button: m.following_follow() });
		return {
			title: deck ? m.missions_follow_named({ deck: nameOf(deck) }) : m.missions_follow(),
			why: m.missions_follow_why(),
			steps: deck ? [press] : [m.missions_deck_open(), press],
			href: deck ? archetypePath(deck.leader, deck.base) : resolve('/meta'),
			icon: SECTION_ICONS['/following'],
			needsAccount: true
		};
	},
	matchups: () => ({
		title: m.missions_matchups(),
		why: m.missions_matchups_why(),
		steps: [m.missions_matchups_read(), m.missions_matchups_colour()],
		href: resolve('/matchups'),
		icon: SECTION_ICONS['/matchups']
	}),
	where: () => ({
		title: m.missions_where(),
		why: m.missions_where_why(),
		steps: [m.missions_where_country(), m.missions_where_upcoming()],
		href: resolve('/where'),
		icon: SECTION_ICONS['/where']
	}),
	collection: () => ({
		title: m.missions_collection(),
		why: m.missions_collection_why(),
		steps: [
			m.missions_collection_mode({ button: m.catalog_collect_mode() }),
			m.missions_collection_count()
		],
		href: resolve('/cards'),
		icon: SECTION_ICONS['/cards'],
		needsAccount: true
	}),
	trend: () => ({
		title: m.missions_trend(),
		why: m.missions_trend_why(),
		steps: [
			m.missions_trend_sort({ choice: m.trend_sort(), growth: m.trend_sort_change() }),
			m.missions_trend_more({ button: m.trend_show_more() })
		],
		href: resolve('/meta/trend'),
		icon: SECTION_ICONS['/meta/trend']
	}),
	explore: () => ({
		title: m.missions_explore(),
		why: m.missions_explore_why(),
		steps: [m.missions_explore_preset(), m.missions_explore_change()],
		href: resolve('/explore'),
		icon: SECTION_ICONS['/explore']
	})
};

/** As players say it: "Darth Vader Cunning". */
const nameOf = ({ leader, base }: SeenDeck) => `${leaderParts(leader).character} ${base}`;

const asParams = ({ leader, base }: SeenDeck) => new URLSearchParams({ leader, base });
