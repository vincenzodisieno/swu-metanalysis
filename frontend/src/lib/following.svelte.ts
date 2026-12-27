import { authState } from '$lib/auth.svelte';
import { missionsState } from '$lib/missions.svelte';
import { m } from '$lib/paraglide/messages';
import { api } from '$lib/services/client';
import { toastState } from '$lib/toast.svelte';
import type { Registry } from '$api-registry/schema';

type Choices = Registry['following.following.choices']['types']['response']['data'];
type Deck = Choices['decks'][number];
type Answer = [{ data: Choices }, null] | [null, { response?: unknown }];

const NOTHING: Choices = { playerId: null, players: [], decks: [], weeklyMail: false };

/**
 * Who the reader is among the players, and what they keep an eye on.
 *
 * Asked once per account and shared by every follow button; each change answers with the
 * whole set of choices, which replaces this one.
 */
function createFollowingState() {
	let choices = $state.raw<Choices>(NOTHING);
	let loadedFor = $state<number | null>(null);

	async function load() {
		const reader = authState.user?.id ?? null;
		if (reader === loadedFor) return;
		loadedFor = reader;
		choices = NOTHING;
		if (reader === null) return;

		const [result, error] = await api.request('following.following.choices', {}).safe();
		if (loadedFor !== reader) return;
		if (error) loadedFor = null;
		else keep(result.data, missionsState.usedBefore);
	}

	function keep(answer: Choices, note: (use: 'claim' | 'follow') => void) {
		choices = answer;
		if (answer.playerId !== null) note('claim');
		if (answer.players.length + answer.decks.length > 0) note('follow');
	}

	/** True when the change was taken; a guest has already been told why it was not. */
	function take([result, error]: Answer): boolean {
		if (!error) {
			keep(result.data, missionsState.used);
			return true;
		}
		if (!authState.user?.isGuest) {
			toastState.error(isFull(error) ? m.following_too_many() : m.common_error_generic());
		}
		return false;
	}

	return {
		load,
		get playerId() {
			return choices.playerId;
		},
		get weeklyMail() {
			return choices.weeklyMail;
		},
		followsPlayer: (id: number) => choices.players.includes(id),
		followsDeck: (deck: Deck) =>
			choices.decks.some((other) => other.leader === deck.leader && other.base === deck.base),

		async claim(playerId: number | null) {
			const body = { playerId };
			return take(await api.request('following.following.claim_player', { body }).safe());
		},
		async followPlayer(playerId: number, following: boolean) {
			const body = { playerId, following };
			return take(await api.request('following.following.follow_player', { body }).safe());
		},
		async followDeck({ leader, base }: Deck, following: boolean) {
			const body = { leader, base, following };
			return take(await api.request('following.following.follow_deck', { body }).safe());
		},
		async setWeeklyMail(subscribed: boolean) {
			const body = { subscribed };
			return take(await api.request('following.following.weekly_mail', { body }).safe());
		}
	};
}

function isFull(error: { response?: unknown }): boolean {
	const response = error.response as { errors?: { code?: string }[] } | undefined;
	return response?.errors?.[0]?.code === 'E_TOO_MANY_FOLLOWED';
}

export const followingState = createFollowingState();
