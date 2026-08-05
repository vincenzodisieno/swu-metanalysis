import { cardArtState, type CardType } from '$lib/cards.svelte';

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
		show(name: string, x: number, y: number, type?: CardType) {
			const front = cardArtState.front(name, type);
			if (!front) return;
			arm({ front, back: cardArtState.back(name, type), name, x, y });
		},
		/**
		 * For art that is already known by URL - the catalog lists printings by
		 * set and number, so it has no reason to go back through the name index.
		 */
		showArt(art: { front: string; back: string | null; name: string }, x: number, y: number) {
			arm({ ...art, x, y });
		},
		move(x: number, y: number) {
			if (pending) pending = { ...pending, x, y };
			if (current) current = { ...current, x, y };
		},
		hide() {
			if (timer) clearTimeout(timer);
			timer = null;
			pending = null;
			current = null;
		}
	};
}

export const cardPreviewState = createCardPreviewState();
