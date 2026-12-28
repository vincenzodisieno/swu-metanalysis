<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Link from '@lucide/svelte/icons/link';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { track } from '$lib/usage';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { authState } from '$lib/auth.svelte';
	import { copyText, deckText } from '$lib/deck-export';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { toastState } from '$lib/toast.svelte';
	import { couldNotBeRead, errorOf } from '$lib/collection.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import DeckAnalysisView from '$lib/components/decks/DeckAnalysisView.svelte';
	import { encodeListQuery } from '$shared/list_query';
	import { encodeList } from '$shared/list_code';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Analysis = Registry['decks.decks.analyze']['types']['response']['data'];

	let { data }: PageProps = $props();

	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);
	const filters = $derived(deckFilters(query));

	let source = $state('');
	/** The list the analysis on screen is of, which the box may already have moved past. */
	let submitted = $state<string | null>(null);
	let analysis = $state.raw<Analysis | null>(null);
	let analyzing = $state(false);
	let failure = $state<string | null>(null);
	let editing = $state(true);
	let name = $state('');
	let saving = $state(false);

	/**
	 * The last list is kept in this browser: the page is opened again after every change
	 * of a card, and pasting the same fifty lines each time was most of using it.
	 */
	const REMEMBERED = 'metanalysis:last-list';

	onMount(() => {
		const entryId = page.url.searchParams.get('entry');
		if (entryId) void checkEntry(entryId);
		else if (page.url.searchParams.has('example')) exampleAsked = true;
		else if (data.shared) submitted = JSON.stringify(data.shared);
		else source = localStorage.getItem(REMEMBERED) ?? '';
	});

	/** Asked for by the address, and answered once the scope is known. */
	let exampleAsked = $state(false);
	$effect(() => {
		if (!ready || !exampleAsked) return;
		exampleAsked = false;
		untrack(tryExample);
	});

	const suggestedName = $derived(
		analysis?.archetype
			? `${analysis.archetype.leader} · ${analysis.archetype.base}`
			: (analysis?.leader?.name ?? '')
	);

	function submit() {
		submitted = source;
		try {
			localStorage.setItem(REMEMBERED, source);
		} catch {
			// A browser that refuses storage only loses the convenience.
		}
	}

	// Asked again when the scope moves: the same list is judged by another meta.
	$effect(() => {
		const list = submitted;
		const q = query.param;
		if (!ready || !list) return;
		untrack(() => analyze(list, q));
	});

	async function analyze(list: string, q: string) {
		analyzing = true;
		failure = null;
		const [result, error] = await api
			.request('decks.decks.analyze', { body: { source: list, q } })
			.safe();
		// A later paste, or a later scope, owns the page by now.
		if (list !== submitted || q !== query.param) return;
		analyzing = false;
		if (error) {
			analysis = null;
			editing = true;
			const unreadable = couldNotBeRead(error);
			failure = unreadable ? m.import_unreadable() : m.common_error_generic();
			if (unreadable) track('deck_unreadable');
			return;
		}
		analysis = result.data;
		editing = false;
		// A list that came by link was never typed here: written out for whoever edits it.
		if (!source) source = asText(result.data);
		track('deck_check');
	}

	const asText = ({ leader, base, main, side }: Analysis) =>
		deckText({ leader: leader?.name ?? null, base: base?.name ?? null, main, side });

	/** This page with the list in its address, under the same filters. */
	async function shareLink({ swudb }: Analysis) {
		const url = new URL(page.url);
		url.searchParams.delete('entry');
		url.searchParams.delete('example');
		url.searchParams.set('list', encodeList(swudb));
		track('deck_check', { detail: 'share' });
		if (await copyText(url.href)) toastState.success(m.lists_link_copied());
		else toastState.error(m.deck_export_copy_failed());
	}

	/** The list that won the scope's latest event: something to look at before pasting. */
	async function tryExample() {
		const winners = encodeListQuery({
			filters: [...query.filters, { field: 'rank', operator: 'eq', value: '1' }],
			sort: [{ field: 'date', direction: 'desc' }]
		});
		const [listed] = await api
			.request('entries.entries.index', { query: { q: winners, perPage: 1 } })
			.safe();
		const id = listed?.data[0]?.id;
		if (id) await checkEntry(String(id));
	}

	/** A list somebody registered at an event, held against the meta like one's own. */
	async function checkEntry(id: string) {
		const [shown] = await api.request('entries.entries.show', { params: { id } }).safe();
		if (!shown) return;

		const { leaderCard, baseCard, mainDeck, sideboard } = shown.data;
		source = deckText({
			leader: [leaderCard?.name, leaderCard?.subtitle].filter(Boolean).join(' | ') || null,
			base: baseCard?.name ?? null,
			main: mainDeck,
			side: sideboard
		});
		submitted = source;
	}

	async function save() {
		if (!submitted) return;
		saving = true;
		const [result, error] = await api
			.request('saved_decks.decks.store', {
				body: { name: name || suggestedName, source: submitted }
			})
			.safe();
		saving = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(m.import_saved());
		await goto(resolve('/(site)/(admin)/lists/[id]', { id: String(result.data.id) }));
	}
</script>

<svelte:head>
	<!-- Somebody's own list, meant for whoever the link was sent to. -->
	{#if data.shared}<meta name="robots" content="noindex" />{/if}
</svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.import_title()}
		subtitle={analysis ? undefined : m.import_subtitle()}
		help={[
			{ label: m.verdict_figure_field(), note: m.import_help_field(), topic: 'win' },
			{ label: m.verdict_figure_pillars(), note: m.import_help_pillars() },
			{ label: m.verdict_figure_near(), note: m.import_help_near(), topic: 'sample' },
			{ label: m.change_title(), note: m.import_help_changes(), topic: 'cards' }
		]}
	/>

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={query.param} />
		{/snippet}
	</FilterBar>

	{#if editing}
		<form
			class="flex flex-col gap-3"
			onsubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<!-- Six rows on a phone: with twelve the buttons were below the first screen, and people
				 left without finding them. -->
			<label class="flex flex-col gap-1.5">
				<span class="text-sm font-medium">{m.import_paste_label()}</span>
				<textarea
					bind:value={source}
					rows="6"
					aria-describedby="list-formats"
					class="w-full rounded-lg border border-input bg-card p-3 font-mono text-base leading-relaxed outline-none focus:border-ring sm:h-75 sm:text-sm"
					placeholder={m.import_placeholder()}
					spellcheck="false"></textarea>
			</label>
			{#if failure}
				<p role="alert" class="text-sm text-destructive">{failure}</p>
			{/if}
			<div class="flex flex-wrap items-center gap-2">
				<Button type="submit" disabled={analyzing || !source.trim()}>
					{analyzing ? m.common_loading() : m.import_analyze()}
				</Button>
				<Button variant="outline" disabled={analyzing} onclick={tryExample}>
					<FlaskConical class="size-4" aria-hidden="true" />
					{m.import_example()}
				</Button>
			</div>
			<p id="list-formats" class="text-sm text-muted-foreground">{m.import_formats()}</p>
		</form>
	{:else}
		<div class="flex flex-wrap items-end gap-2">
			<Button variant="outline" onclick={() => (editing = true)}>
				<PencilLine class="size-4" aria-hidden="true" />
				{m.import_edit()}
			</Button>
			{#if analysis}
				{@const checked = analysis}
				<Button variant="outline" onclick={() => shareLink(checked)}>
					<Link class="size-4" aria-hidden="true" />
					{m.import_share()}
				</Button>
			{/if}
			<!-- Saving is the one thing here that needs an account: reading a list against the
				 meta is for anybody. -->
			{#if authState.isAuthenticated}
				<div class="ml-auto flex w-full items-end gap-2 sm:w-auto">
					<div class="min-w-0 flex-1 sm:w-72">
						<Input
							aria-label={m.import_name_label()}
							placeholder={suggestedName || m.import_name_label()}
							bind:value={name}
							maxlength={120}
						/>
					</div>
					<Button disabled={saving || !(name || suggestedName)} onclick={save}>
						{m.import_save()}
					</Button>
				</div>
			{:else}
				<a
					href={resolve('/login')}
					class="ml-auto inline-flex min-h-10 items-center text-sm text-primary hover:underline"
				>
					{m.import_sign_in()}
				</a>
			{/if}
		</div>
	{/if}

	{#if analyzing && !analysis}
		<Skeleton class="h-56 w-full" rounded="md" />
	{:else if analysis}
		<div class={analyzing ? 'opacity-60 transition-opacity' : ''}>
			<DeckAnalysisView {analysis} name={name || suggestedName || m.import_title()} />
		</div>
	{/if}
</div>
