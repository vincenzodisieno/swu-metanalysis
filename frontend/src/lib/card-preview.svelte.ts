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
 */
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
			current = { front, back: cardArtState.back(name, type), name, x, y };
		},
		/**
		 * For art that is already known by URL - the catalog lists printings by
		 * set and number, so it has no reason to go back through the name index.
		 */
		showArt(art: { front: string; back: string | null; name: string }, x: number, y: number) {
			current = { ...art, x, y };
		},
		move(x: number, y: number) {
			if (current) current = { ...current, x, y };
		},
		hide() {
			current = null;
		}
	};
}

export const cardPreviewState = createCardPreviewState();
