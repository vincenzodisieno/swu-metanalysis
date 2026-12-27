import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import type { BadgeVariant } from '$lib/components/common/Badge.svelte';
import type { FeedSlot, SocialKind, SocialState } from '$shared/social';
import type { Registry } from '$api-registry/schema';

export type SocialPage = Registry['social.social.index']['types']['response']['data'];
export type SocialDay = SocialPage['days'][number];
/** A post or a story: they are told apart by the list they come in. */
export type SocialPost = SocialDay['posts'][number];

export const SOCIAL_KIND_LABELS: Record<SocialKind, () => string> = {
	winners: m.social_kind_winners,
	podium: m.social_kind_podium,
	lists: m.social_kind_lists,
	movers: m.social_kind_movers,
	meta: m.social_kind_meta,
	cards: m.social_kind_cards,
	matchups: m.social_kind_matchups,
	countries: m.social_kind_countries,
	spotlight: m.social_kind_spotlight,
	calendar: m.social_kind_calendar,
	underdogs: m.social_kind_underdogs,
	journey: m.social_kind_journey,
	preview: m.social_kind_preview,
	room: m.social_kind_room,
	record: m.social_kind_record,
	roundone: m.social_kind_roundone,
	sides: m.social_kind_sides,
	pilots: m.social_kind_pilots,
	techs: m.social_kind_techs,
	budget: m.social_kind_budget,
	sideboards: m.social_kind_sideboards,
	eternal: m.social_kind_eternal,
	bases: m.social_kind_bases,
	trajectory: m.social_kind_trajectory,
	yearago: m.social_kind_yearago,
	artist: m.social_kind_artist,
	quiz: m.social_kind_quiz,
	year: m.social_kind_year,
	weekend: m.social_kind_weekend,
	champion: m.social_kind_champion,
	duel: m.social_kind_duel,
	card: m.social_kind_card,
	price: m.social_kind_price,
	unbeaten: m.social_kind_unbeaten,
	country: m.social_kind_country,
	throwback: m.social_kind_throwback,
	sleeper: m.social_kind_sleeper,
	underdog: m.social_kind_underdog,
	nemesis: m.social_kind_nemesis,
	comeback: m.social_kind_comeback,
	tech: m.social_kind_tech,
	odds: m.social_kind_odds,
	cheap: m.social_kind_cheap,
	copies: m.social_kind_copies,
	rivals: m.social_kind_rivals,
	reveal: m.social_kind_reveal,
	pilot: m.social_kind_pilot
};

export const FEED_SLOT_LABELS: Record<FeedSlot, () => string> = {
	midday: m.social_slot_midday,
	afternoon: m.social_slot_afternoon,
	evening: m.social_slot_evening
};

/** "il meta di adesso, sera" */
export const postName = (post: SocialPost): string =>
	`${SOCIAL_KIND_LABELS[post.kind]()}, ${FEED_SLOT_LABELS[post.slot as FeedSlot]()}`;

/** What a day still has to put out: neither published nor turned down. */
export const waitingOn = ({ posts, stories }: SocialDay): SocialPost[] =>
	[...posts, ...stories].filter(isWaiting);

export const isWaiting = ({ state }: SocialPost): boolean =>
	state === 'ready' || state === 'failed';

/** "2 post, 5 storie" */
export function contentsOf(posts: number, stories: number): string {
	const counted: string[] = [];
	if (posts === 1) counted.push(m.social_count_post());
	if (posts > 1) counted.push(m.social_count_posts({ count: posts }));
	if (stories === 1) counted.push(m.social_count_story());
	if (stories > 1) counted.push(m.social_count_stories({ count: stories }));
	return counted.join(', ');
}

/** "sabato 26 dicembre", or "sab 26 dic" where there is little room. */
export function dayName(day: string, width: 'long' | 'short'): string {
	const format = new Intl.DateTimeFormat(getLocale(), {
		weekday: width,
		day: 'numeric',
		month: width,
		timeZone: 'UTC'
	});
	return format.format(new Date(`${day}T00:00:00Z`));
}

export const SOCIAL_STATE_BADGES: Record<
	SocialState,
	{ label: () => string; badge: BadgeVariant }
> = {
	ready: { label: m.social_state_ready, badge: 'outline' },
	published: { label: m.social_state_published, badge: 'success' },
	skipped: { label: m.social_state_skipped, badge: 'secondary' },
	failed: { label: m.social_state_failed, badge: 'destructive' }
};

/**
 * Hands the pictures over in the way that takes the fewest steps: a phone offers its share
 * sheet, where Instagram is, and anything else saves them in order.
 */
export async function takePictures(post: SocialPost): Promise<void> {
	const files = await Promise.all(
		post.pictures.map((address, index) =>
			pictureFile(address, `${post.day}-${post.kind}-${post.id}-${index + 1}.jpg`)
		)
	);
	if (isPhone() && navigator.canShare?.({ files })) {
		await navigator.share({ files }).catch(() => undefined);
		return;
	}
	for (const file of files) save(file);
}

async function pictureFile(address: string, name: string): Promise<File> {
	const response = await fetch(address);
	if (!response.ok) throw new Error(`${address} answered ${response.status}`);
	return new File([await response.blob()], name, { type: 'image/jpeg' });
}

function save(file: File) {
	const url = URL.createObjectURL(file);
	const link = document.createElement('a');
	link.href = url;
	link.download = file.name;
	link.click();
	URL.revokeObjectURL(url);
}

const isPhone = () => window.matchMedia('(pointer: coarse)').matches;
