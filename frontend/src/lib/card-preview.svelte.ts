import { artByUrl } from '$lib/art';
import { cardArtState, type CardType } from '$lib/cards.svelte';

/** A card as a caller knows it: by name, or by the printing the API resolved it to. */
export type CardReference = {
	name: string;
	type?: CardType;
	art?: { front: string; back: string | null } | null;
};

export type PrintedCard = { front: string; back: string | null };

/**
 * Both faces of a card, in the reader's language.
 *
 * The thumbnails need no index, but the card as printed does: which back belongs to
 * which leader, and which translation exists, is only written there. It is fetched on
 * the first card anybody looks at rather than on every page.
 */
export async function printedCard({ name, type, art }: CardReference): Promise<PrintedCard | null> {
	let front = art?.front ?? null;
	let back = art?.back ?? null;
	if (!front) {
		await cardArtState.load();
		front = cardArtState.front(name, type);
		back = cardArtState.back(name, type);
	}
	if (!front) return null;
	return { front: artByUrl(front, 'card'), back: back ? artByUrl(back, 'card') : null };
}

/**
 * The hovered-card preview.
 *
 * Thumbnails in the tables are deliberately small - the tables are the point,
 * not the art - so the full card is shown on hover instead of enlarging every
 * row. One shared overlay rather than one per thumbnail: a leaderboard renders
 * seventy of them and a table of decklists many more.
 *
 * Holding Ctrl flips to the back face, which for a leader is its deployed
 * side; that is the half a player actually needs to read.
 *
 * The overlay only opens once the pointer has rested on a card. Without the
 * hold it fires on every card the pointer merely crosses on its way somewhere
 * else - a standings table is a wall of thumbnails, and reaching the button at
 * the end of a row used to flash the overlay open half a dozen times. Short
 * enough that a deliberate hover still feels immediate.
 */
const HOVER_DELAY_MS = 200;

type PreviewState = {
	front: string;
	back: string | null;
	name: string;
	x: number;
	y: number;
};

function createCardPreviewState() {
	let current = $state<PreviewState | null>(null);
	let ctrlHeld = $state(false);

	// What the pointer is currently over, which is not yet what is shown: the
	// coordinates keep updating while the countdown runs, so the overlay opens
	// where the pointer ended up rather than where it entered.
	let pending: PreviewState | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;

	// Where the pointer rests while its card is still being looked up.
	let pointer = { x: 0, y: 0 };
	let asked = 0;

	function arm(next: PreviewState) {
		pending = next;
		if (timer) return;
		timer = setTimeout(() => {
			timer = null;
			current = pending;
		}, HOVER_DELAY_MS);
	}

	return {
		get current() {
			return current;
		},
		/** Only meaningful while something is hovered. */
		get showingBack() {
			return ctrlHeld && current?.back !== null;
		},
		get ctrlHeld() {
			return ctrlHeld;
		},
		setCtrl(held: boolean) {
			ctrlHeld = held;
		},
		async show(card: CardReference, x: number, y: number) {
			pointer = { x, y };
			asked += 1;
			const mine = asked;
			const printed = await printedCard(card);
			// The pointer has moved on to another card, or off all of them.
			if (!printed || mine !== asked) return;
			arm({ ...printed, name: card.name, ...pointer });
		},
		move(x: number, y: number) {
			pointer = { x, y };
			if (pending) pending = { ...pending, x, y };
			if (current) current = { ...current, x, y };
		},
		hide() {
			asked += 1;
			if (timer) clearTimeout(timer);
			timer = null;
			pending = null;
			current = null;
		}
	};
}

export const cardPreviewState = createCardPreviewState();
