import { missionsState } from '$lib/missions.svelte';
import type { Registry } from '$api-registry/schema';

export type FieldReport = Registry['meta.meta.field']['types']['response']['data'];
export type FieldDeck = FieldReport['field'][number];
export type Candidate = FieldReport['candidates'][number];
export type Deck = { leader: string; base: string };

type NamedDeck = Deck & { weight: number };
export type FieldSpec = { decks: NamedDeck[]; rest: boolean };

export const keyOf = (deck: Deck) => `${deck.leader}||${deck.base}`;

/**
 * The tournament somebody expects, as they are editing it.
 *
 * Until the first change there is no spec: the field is the scope's own, and that is
 * what the API is asked for. The first change starts from what is on screen, so nothing
 * moves except the deck that was touched.
 */
export function createExpectedField(start: { spec: FieldSpec | null; country: string | null }) {
	let spec = $state.raw<FieldSpec | null>(start.spec);
	let country = $state<string | null>(start.country);
	let report = $state.raw<FieldReport | null>(null);

	function editable(): FieldSpec {
		if (spec) return spec;
		const shown = report?.field ?? [];
		return {
			decks: shown.map(({ leader, base, weight }) => ({ leader, base, weight: round1(weight) })),
			rest: true
		};
	}

	function withoutDeck(deck: Deck): NamedDeck[] {
		return editable().decks.filter((row) => keyOf(row) !== keyOf(deck));
	}

	return {
		get spec() {
			return spec;
		},
		get country() {
			return country;
		},
		get report() {
			return report;
		},
		set report(next: FieldReport | null) {
			report = next;
		},
		/** As it rides in the address and in every request; empty for the scope's own field. */
		get param() {
			return spec ? JSON.stringify(spec) : '';
		},
		get excluded() {
			return (spec?.decks ?? []).filter((deck) => deck.weight === 0);
		},
		/** What was typed for a deck, which is not what it counts as once the field is full. */
		givenWeight(deck: FieldDeck) {
			const typed = spec?.decks.find((row) => keyOf(row) === keyOf(deck));
			return typed?.weight ?? round1(deck.weight);
		},
		setWeight(deck: Deck, value: number) {
			if (!Number.isFinite(value)) return;
			const weight = Math.max(0, Math.min(100, round1(value)));
			missionsState.used('field');
			const decks = editable().decks;
			const named = decks.some((row) => keyOf(row) === keyOf(deck));
			spec = {
				rest: editable().rest,
				decks: named
					? decks.map((row) => (keyOf(row) === keyOf(deck) ? { ...row, weight } : row))
					: [...decks, { leader: deck.leader, base: deck.base, weight }]
			};
		},
		restore(deck: Deck) {
			spec = { rest: editable().rest, decks: withoutDeck(deck) };
		},
		toggleRest() {
			const current = editable();
			spec = { ...current, rest: !current.rest };
		},
		reset() {
			spec = null;
		},
		/** Shares typed for one country's field mean nothing in another's, so it starts again. */
		chooseCountry(next: string | null) {
			if (next === country) return;
			country = next;
			spec = null;
		}
	};
}

export type ExpectedField = ReturnType<typeof createExpectedField>;

/** The spec an address carries, or none where it was cut or edited by hand. */
export function parseSpec(raw: string | null): FieldSpec | null {
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as FieldSpec;
		return Array.isArray(parsed.decks) ? parsed : null;
	} catch {
		return null;
	}
}

export const round1 = (value: number) => Math.round(value * 10) / 10;
