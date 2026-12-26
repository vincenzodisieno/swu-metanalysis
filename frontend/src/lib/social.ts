import { m } from '$lib/paraglide/messages';
import type { BadgeVariant } from '$lib/components/common/Badge.svelte';
import type { FeedSlot, SocialKind, SocialState } from '$shared/social';
import type { Registry } from '$api-registry/schema';

export type SocialPage = Registry['social.social.index']['types']['response']['data'];
/** A post or a story: they are told apart by the list they come in. */
export type SocialPost = SocialPage['posts'][number];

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
	weekend: m.social_kind_weekend,
	champion: m.social_kind_champion,
	duel: m.social_kind_duel,
	card: m.social_kind_card,
	price: m.social_kind_price,
	unbeaten: m.social_kind_unbeaten,
	country: m.social_kind_country,
	throwback: m.social_kind_throwback,
	sleeper: m.social_kind_sleeper
};

export const FEED_SLOT_LABELS: Record<FeedSlot, () => string> = {
	midday: m.social_slot_midday,
	evening: m.social_slot_evening
};

/** "il meta di adesso, sera" */
export const postName = (post: SocialPost): string =>
	`${SOCIAL_KIND_LABELS[post.kind]()}, ${FEED_SLOT_LABELS[post.slot as FeedSlot]()}`;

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
