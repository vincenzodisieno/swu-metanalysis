import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { apiGet, buildsDocument, deferred, defaultQuery, optionsFrom } from '$lib/server/api';
import { breadcrumbs } from '$lib/server/structured-data';
import { sameArchetype, slug } from '$lib/archetype';
import { deckLabel } from '$lib/utils';
import { decodeListQuery, encodeListQuery, PLACEMENT_FIELD } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
type DeckCards = Registry['meta.meta.deck_cards']['types']['response']['data'];
type DeckSuggestion = Registry['meta.meta.deck_suggestion']['types']['response']['data'];
type DeckMatchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];
type Entry = Registry['entries.entries.index']['types']['response']['data'][number];
type Pilots = Registry['meta.meta.deck_pilots']['types']['response']['data'];
type Movement = Registry['weeks.weekly.archetype']['types']['response']['data'];

/**
 * How many real lists travel with the page.
 *
 * More than fit on a screen, because the panel they land in scrolls inside
 * itself: the number is what a reader can usefully page through by hand, not
 * what fits above a fold that no longer exists.
 */
const SAMPLE_LISTS = '30';

/** The body of the page, as opposed to what names it. */
export type ArchetypeExtra = {
	cards: DeckCards | null;
	matchups: DeckMatchup[] | null;
	lists: Entry[] | null;
	pilots: Pilots | null;
	/** The lists above stopped at SAMPLE_LISTS, so they are not every list there is. */
	listsCapped: boolean;
	movement: Movement | null;
	/** The fifty and ten the archetype's own results point at; see suggestDeck. */
	suggestion: DeckSuggestion | null;
};

/**
 * The three populations the same breakdown is read over.
 *
 * A cut is a ceiling on the rank, so "won it" is a cut of one - the same filter
 * the rest of the app spells, rather than a special case invented here.
 */
const POPULATIONS = { all: null, top8: 8, winners: 1 } as const;
export type Population = keyof typeof POPULATIONS;

const isPopulation = (value: string | null): value is Population =>
	value !== null && Object.hasOwn(POPULATIONS, value);

/**
 * One archetype, as a page of its own.
 *
 * The address carries slugs rather than the names themselves, so it survives
 * punctuation and reads aloud. Which archetype that is gets settled by asking
 * the standings and matching on the slug: the standings are needed anyway - for
 * the figures and for the rank - so the identity comes for free, and an
 * archetype nobody has registered in this scope is a 404 rather than a page of
 * empty tables.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);

	/*
	 * The cut is stripped out of the scope this page reads.
	 *
	 * It is sticky, so a reader who set "Top 8" on the standings arrives here with
	 * it still on - and this page states the cut for itself, over the card tables,
	 * where it means something narrower. Left in, the same word would be applied
	 * twice from two places, one of them invisible.
	 */
	const asked = await defaultQuery(event.url, options);
	const q = encodeListQuery({
		filters: decodeListQuery(asked).filters.filter((filter) => filter.field !== PLACEMENT_FIELD),
		sort: []
	});

	const population = isPopulation(event.url.searchParams.get('among'))
		? (event.url.searchParams.get('among') as Population)
		: 'all';

	/*
	 * The cut for the chosen population, folded into the scope the rest of the
	 * page is built from. Written over the reader's own placement filter rather
	 * than beside it: two ceilings on one rank is the tighter of the two, and
	 * which one won would not be visible anywhere.
	 */
	const cut = POPULATIONS[population];
	const scoped =
		cut === null
			? q
			: encodeListQuery({
					filters: [
						...decodeListQuery(q).filters,
						{ field: PLACEMENT_FIELD, operator: 'lte', value: cut }
					],
					sort: []
				});

	const standings = await apiGet<DeckScore[]>('meta/deck-scores', { ...options, query: { q } });
	if (!standings) error(503, 'Upstream unavailable');

	const index = standings.findIndex((deck) =>
		sameArchetype(deck, event.params.leader, event.params.base)
	);

	/*
	 * Absent from this scope is not the same as absent.
	 *
	 * The page carries the same filter bar as every other data page, so a reader
	 * can narrow to a set the archetype was never registered in - and answering
	 * that with a 404 would tell them the deck does not exist when what does not
	 * exist is the intersection. The archive is asked once more without filters:
	 * a deck that is there is shown with an empty-scope notice and its filters
	 * still on, and only a pair nobody ever registered is a real 404.
	 */
	const known =
		index >= 0
			? null
			: ((await apiGet<DeckScore[]>('meta/deck-scores', {
					...options,
					query: { q: encodeListQuery({ filters: [], sort: [] }) }
				})) ?? []);
	const anywhere = known?.find((row) => sameArchetype(row, event.params.leader, event.params.base));

	const deck = index >= 0 ? standings[index] : anywhere;
	if (!deck) error(404, 'Not found');

	const outOfScope = index < 0;
	const title = deckLabel(deck.leader, deck.base);

	const matchupsPromise = outOfScope
		? Promise.resolve<DeckMatchup[] | null>([])
		: apiGet<DeckMatchup[]>('meta/deck-matchups', {
				...options,
				query: { q, leader: deck.leader, base: deck.base }
			});

	const listsPromise = outOfScope
		? Promise.resolve<Entry[] | null>([])
		: apiGet<Entry[]>('entries', {
				...options,
				query: {
					perPage: SAMPLE_LISTS,
					q: encodeListQuery({
						filters: [
							...decodeListQuery(q).filters,
							{ field: 'leaderLabel', operator: 'eq', value: deck.leader },
							{ field: 'baseArchetype', operator: 'eq', value: deck.base }
						],
						sort: [{ field: 'rank', direction: 'asc' }]
					})
				}
			});

	/*
	 * The opponent the card table is restricted to, resolved out of the matchups
	 * rather than parsed out of the address.
	 *
	 * The address carries slugs, like the archetype's own does, and the matchups
	 * are the list of pairs this deck has actually faced - so an opponent that
	 * matches nothing there is one it never played, and the restriction is simply
	 * dropped rather than answering an empty table. Waiting for the matchups
	 * costs a round trip, and only when an opponent was asked for.
	 */
	const askedVersus = event.url.searchParams.get('vs');
	const versus =
		askedVersus && !outOfScope
			? ((await matchupsPromise)?.find(
					(row) => `${slug(row.leader)}--${slug(row.base)}` === askedVersus
				) ?? null)
			: null;

	const cardsPromise = outOfScope
		? Promise.resolve<DeckCards | null>(null)
		: apiGet<DeckCards>('meta/deck-cards', {
				...options,
				query: {
					q: scoped,
					leader: deck.leader,
					base: deck.base,
					...(versus ? { oppLeader: versus.leader, oppBase: versus.base } : {})
				}
			});

	/*
	 * How the deck moved over the last closed weekend, which is a different
	 * question from everything else on the page: the rest answers to the scope
	 * the reader chose, this one always means "since last weekend". Null where
	 * the deck was not played then, which the page draws as nothing.
	 */
	// Over the same lists as the card tables, cut included, and never narrowed to
	// one matchup: a deck is built for the field, not for one opponent.
	const suggestionPromise = outOfScope
		? Promise.resolve<DeckSuggestion | null>(null)
		: apiGet<DeckSuggestion>('meta/deck-suggestion', {
				...options,
				query: { q: scoped, leader: deck.leader, base: deck.base }
			});

	const pilotsPromise = outOfScope
		? Promise.resolve<Pilots | null>(null)
		: apiGet<Pilots>('meta/deck-pilots', {
				...options,
				query: { q, leader: deck.leader, base: deck.base }
			});

	const movementPromise = outOfScope
		? Promise.resolve<Movement | null>(null)
		: apiGet<Movement>('weeks/archetype', {
				...options,
				query: { q, leader: deck.leader, base: deck.base }
			});

	/*
	 * Everything that is not needed to name the page or to answer 404.
	 *
	 * The standings above settle which archetype this is, its rank and its
	 * figures, and a pair nobody registered is a 404 - so those are waited for.
	 * The card tables, the matchups, the sample lists and last weekend's movement
	 * are the body of the page: on a client-side navigation it draws now and they
	 * fill in. See deferred.
	 */
	const extra = (async (): Promise<ArchetypeExtra> => {
		const [matchups, lists, pilots, movement] = await Promise.all([
			matchupsPromise,
			listsPromise,
			pilotsPromise,
			movementPromise
		]);
		return {
			cards: await cardsPromise,
			matchups,
			lists,
			pilots,
			listsCapped: (lists?.length ?? 0) >= Number(SAMPLE_LISTS),
			movement,
			suggestion: await suggestionPromise
		};
	})();

	return {
		extra: buildsDocument(event)
			? await extra
			: deferred(extra, {
					cards: null,
					matchups: null,
					lists: null,
					pilots: null,
					listsCapped: false,
					movement: null,
					suggestion: null
				}),
		q,
		/*
		 * The scope exactly as the address carries it, cut included. The page
		 * compares its own filter state against this: comparing against the
		 * stripped one would see a difference that stripping had just created and
		 * navigate again for ever.
		 */
		scopeQ: asked,
		population,
		versus: versus ? { leader: versus.leader, base: versus.base } : null,
		deck,
		outOfScope,
		// Read off the order the standings came in, which is the order the meta
		// table shows: a rank computed here would be a second opinion.
		rank: index + 1,
		fieldSize: standings.length,
		meta: {
			title,
			description: m.seo_archetype_description({ deck: title }),
			image: resolve('/og/[kind]/[id]', {
				kind: 'archetype',
				id: `${event.params.leader}--${event.params.base}`
			})
		},
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.seo_meta_title(), path: '/meta' },
				{ name: title, path: `/meta/${event.params.leader}/${event.params.base}` }
			])
		]
	};
};
