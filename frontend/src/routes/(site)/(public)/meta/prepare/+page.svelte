<script lang="ts">
	import { untrack } from 'svelte';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import FileInput from '@lucide/svelte/icons/file-input';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import DeckPicker from '$lib/components/common/DeckPicker.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import BestAgainstField from '$lib/components/prepare/BestAgainstField.svelte';
	import DeckAgainstField from '$lib/components/prepare/DeckAgainstField.svelte';
	import FieldEditor from '$lib/components/prepare/FieldEditor.svelte';
	import PracticePanel from '$lib/components/prepare/PracticePanel.svelte';
	import {
		createExpectedField,
		keyOf,
		parseSpec,
		type Deck
	} from '$lib/components/prepare/expected-field.svelte';
	import type { Registry } from '$api-registry/schema';

	type DeckReport = NonNullable<Registry['meta.meta.field_deck']['types']['response']['data']>;

	/**
	 * The tournament a reader expects on one side, what it does to a deck on the other:
	 * a share changed on the left moves every figure on the right.
	 *
	 * Everything on screen rides in the address, so a preparation is a link one can send
	 * to a team-mate the night before and it opens on exactly the same field.
	 */
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);
	const filters = $derived(deckFilters(query));

	const param = (name: string) => page.url.searchParams.get(name);

	function readDeck(): Deck | null {
		const leader = param('leader');
		const base = param('base');
		return leader && base ? { leader, base } : null;
	}

	const field = createExpectedField(
		untrack(() => ({ spec: parseSpec(param('field')), country: param('fieldCountry') }))
	);
	let selected = $state.raw<Deck | null>(untrack(readDeck));

	type View = 'deck' | 'best' | 'practice';
	/** Opens on the question that has an answer: the best decks until one is chosen. */
	let view = $state<View>(untrack(() => (selected ? 'deck' : 'best')));

	let loading = $state(true);
	let loadError = $state(false);
	let deckReport = $state.raw<DeckReport | null>(null);
	let deckLoading = $state(false);

	$effect(() => {
		const wanted: Record<string, string> = {
			field: field.param,
			fieldCountry: field.country ?? '',
			leader: selected?.leader ?? '',
			base: selected?.base ?? ''
		};
		untrack(() => writeParams(wanted));
	});

	function writeParams(values: Record<string, string>) {
		const url = new URL(window.location.href);
		for (const [name, value] of Object.entries(values)) {
			if (value) url.searchParams.set(name, value);
			else url.searchParams.delete(name);
		}
		if (url.href === window.location.href) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with its search params changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	type Question = { q: string; field?: string; fieldCountry?: string };
	const question = $derived<Question>({
		q: query.param,
		field: field.param || undefined,
		fieldCountry: field.country ?? undefined
	});

	$effect(() => {
		const asked = question;
		if (!ready) return;
		untrack(() => loadField(asked));
	});

	async function loadField(asked: Question) {
		loading = true;
		const [result, error] = await api.request('meta.meta.field', { query: asked }).safe();
		if (asked !== question) return;
		loading = false;
		loadError = Boolean(error);
		if (!error) field.report = result.data;
	}

	$effect(() => {
		const asked = question;
		const deck = selected;
		if (!ready) return;
		untrack(() => loadDeck(asked, deck));
	});

	async function loadDeck(asked: Question, deck: Deck | null) {
		if (!deck) {
			deckReport = null;
			return;
		}
		deckLoading = true;
		const [result, error] = await api
			.request('meta.meta.field_deck', {
				query: { ...asked, leader: deck.leader, base: deck.base }
			})
			.safe();
		if (asked !== question || deck !== selected) return;
		deckLoading = false;
		deckReport = error ? null : result.data;
	}

	const candidates = $derived(field.report?.candidates ?? []);
	/** The chosen deck with its colour, once the scope has said which it is. */
	const chosen = $derived.by(() => {
		const deck = selected;
		if (!deck) return null;
		return candidates.find((row) => keyOf(row) === keyOf(deck)) ?? deck;
	});

	function choose(deck: Deck | null) {
		selected = deck ? { leader: deck.leader, base: deck.base } : null;
		if (deck) view = 'deck';
	}

	const scopeCountry = $derived(String(query.valueOf('country') ?? ''));

	/**
	 * A country in the filter bar narrows the matchups too, which is the one reading the
	 * field's own country exists to avoid - and the bar is the natural place to look for
	 * one, so it is the mistake people make.
	 */
	function worldMatchups() {
		if (!field.country) field.chooseCountry(scopeCountry);
		query.clear('country');
	}

	const VIEWS = [
		{ id: 'best', label: m.prepare_view_best(), icon: ListOrdered },
		{ id: 'deck', label: m.prepare_view_deck(), icon: Crosshair },
		{ id: 'practice', label: m.prepare_view_practice(), icon: Dumbbell }
	];
</script>

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.prepare_title()}
		help={[
			{ label: m.prepare_field_title(), note: m.prepare_field_hint(), topic: 'relevance' },
			{ label: m.prepare_expected(), note: m.prepare_ranking_hint(), topic: 'win' },
			{ label: m.prepare_effect(), note: m.prepare_deck_hint(), topic: 'matchups' },
			{ label: m.rounds_label(), note: m.rounds_help() }
		]}
	/>

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={query.param} />
		{/snippet}
	</FilterBar>

	<div class="grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[23rem_minmax(0,1fr)]">
		<FieldEditor {field} q={query.param} {scopeCountry} onworld={worldMatchups} />

		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex flex-wrap items-center gap-2">
				<Segmented
					label={m.prepare_view_label()}
					segments={VIEWS}
					value={view}
					onchange={(id) => (view = id as View)}
				/>
			</div>

			{#if view === 'best'}
				<p class="max-w-[70ch] text-sm text-pretty text-muted-foreground">
					{m.prepare_best_hint()}
				</p>
				{#if loadError}
					<StateMessage state="error" />
				{:else}
					<BestAgainstField
						{candidates}
						loading={loading && field.report === null}
						{selected}
						onpick={choose}
					/>
				{/if}
			{:else if view === 'deck'}
				<div class="flex flex-wrap items-center gap-2">
					<DeckPicker
						label={m.prepare_deck_pick()}
						placeholder={m.prepare_deck_pick()}
						q={query.param}
						value={chosen}
						clearable
						onchange={choose}
					/>
					{#if selected}
						<Button
							variant="outline"
							size="sm"
							href={archetypePath(selected.leader, selected.base)}
						>
							{m.prepare_open_deck()}
						</Button>
					{/if}
					<Button variant="outline" size="sm" href={resolve('/lists/import')}>
						<FileInput class="size-4" aria-hidden="true" />
						{m.prepare_check_list()}
					</Button>
				</div>
				{#if !selected}
					<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
						{m.prepare_deck_empty()}
					</p>
				{:else if deckReport}
					<div class={deckLoading ? 'opacity-60 transition-opacity' : ''}>
						<DeckAgainstField report={deckReport} />
					</div>
				{:else if deckLoading}
					<Skeleton class="h-80 w-full" rounded="md" />
				{:else}
					<p class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
						{m.prepare_deck_missing()}
					</p>
				{/if}
			{:else}
				<PracticePanel
					q={query.param}
					field={field.param}
					country={field.country}
					deck={selected}
				/>
			{/if}
		</div>
	</div>
</div>
