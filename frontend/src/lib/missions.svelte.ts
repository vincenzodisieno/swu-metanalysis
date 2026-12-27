import { browser } from '$app/environment';
import { m } from '$lib/paraglide/messages';
import { releaseState } from '$lib/releases.svelte';
import { searchState } from '$lib/search.svelte';
import { toastState } from '$lib/toast.svelte';
import { track, whenUsed } from '$lib/usage';
import type { UsageEventName } from '$shared/usage';
import {
	isOnTrial,
	missionFor,
	missionOf,
	newHabits,
	withAllToTry,
	withDeck,
	withDone,
	withPage,
	withPlayer,
	withProposal,
	withSkip,
	withStart,
	withUse,
	type Habits,
	type MissionKey,
	type SeenDeck,
	type SeenPlayer,
	type Use
} from '$shared/missions';
import { today } from '$shared/weeks';

/**
 * What this browser has used of the site, and the one thing worth showing it next.
 *
 * Kept here and never sent: the site says it does not follow anybody from one day to the
 * next, and this would. What it costs is that a phone and a computer learn apart.
 */
const STORE = 'metanalysis:missions';

function read(): Habits {
	if (!browser) return newHabits();
	try {
		return { ...newHabits(), ...JSON.parse(localStorage.getItem(STORE) ?? '{}') };
	} catch {
		// Blocked or spoilt storage: every visit is then a first one, and nothing is proposed.
		return newHabits();
	}
}

function write(habits: Habits) {
	try {
		localStorage.setItem(STORE, JSON.stringify(habits));
	} catch {
		// As above.
	}
}

function createMissionsState() {
	let habits = $state.raw<Habits>(newHabits());
	let proposed = $state<MissionKey | null>(null);
	let running = $state<MissionKey | null>(null);

	/**
	 * Read from the storage every time: another tab may have written since, and a page that
	 * notes something in an effect would run it for ever if this read its own state.
	 */
	function remember(change: (habits: Habits) => Habits) {
		const next = change(read());
		write(next);
		habits = next;
	}

	/** What is tried by whoever runs the site says nothing about what helps a reader. */
	function count(event: UsageEventName, key: MissionKey) {
		if (!isOnTrial(read(), key)) track(event, { detail: key });
	}

	function propose() {
		if (running || proposed) return;
		if (isBusyElsewhere()) return goOn(TOAST_MS);
		const key = missionFor(read(), today());
		if (!key) return;
		remember((known) => withProposal(known, key, today()));
		if (!isOnTrial(habits, key) && habits.missions[key]?.state !== 'proposed') return;
		proposed = key;
		count('mission_shown', key);
	}

	/** On trial the next one follows at once, without a page being opened in between. */
	function goOn(wait = 0) {
		if (habits.toTry.length > 0) setTimeout(propose, wait);
	}

	function finish(wait = 0) {
		const key = running;
		if (!key) return;
		running = null;
		count('mission_done', key);
		remember((known) => withDone(known, key, today()));
		goOn(wait);
	}

	return {
		get habits() {
			return habits;
		},
		get proposed() {
			return proposed;
		},
		get running() {
			return running;
		},

		openedPage: (route: string) => remember((known) => withPage(known, route, today())),
		openedDeck: (deck: SeenDeck) => remember((known) => withDeck(known, deck)),
		openedPlayer: (player: SeenPlayer) => remember((known) => withPlayer(known, player)),
		used(use: Use) {
			remember((known) => withUse(known, use));
			if (!running || missionOf(running).doneBy !== use) return;
			finish(TOAST_MS);
			toastState.success(m.missions_done(), TOAST_MS);
		},
		/** The account says so, from another day or another device: nothing was done just now. */
		usedBefore: (use: Use) => remember((known) => withUse(known, use)),

		propose,
		/** Not answered: it may come back another day. */
		putAway() {
			proposed = null;
		},
		start(key: MissionKey) {
			proposed = null;
			running = key;
			remember(withStart);
			count('mission_started', key);
		},
		skip() {
			const key = proposed;
			if (!key) return;
			proposed = null;
			count('mission_skipped', key);
			remember((known) => withSkip(known, key, today()));
			goOn();
		},
		finish: () => finish(),
		/** Closed half way: not learnt, and not refused either. */
		leave() {
			running = null;
		},
		turn(isOff: boolean) {
			proposed = null;
			remember((known) => ({ ...known, isOff }));
		},

		/** For whoever runs the site: all of them now, instead of over the weeks. */
		tryAll() {
			releaseState.dismiss();
			running = null;
			proposed = null;
			remember(withAllToTry);
			propose();
		},
		stopTrying() {
			running = null;
			proposed = null;
			remember((known) => ({ ...known, toTry: [] }));
		}
	};
}

/** The card and the message share a corner: the next one waits for it to go. */
const TOAST_MS = 4_000;

/** Somebody who is typing, searching or being told of a new version is not interrupted. */
const isBusyElsewhere = () =>
	document.hidden ||
	releaseState.open ||
	searchState.visible ||
	document.querySelector('dialog[open]') !== null ||
	document.activeElement?.matches('input, textarea, select') === true;

export const missionsState = createMissionsState();

whenUsed((name, route) => {
	if (name === 'view' && route) missionsState.openedPage(route);
	if (name === 'filter' || name === 'deck_check' || name === 'explore') missionsState.used(name);
});
