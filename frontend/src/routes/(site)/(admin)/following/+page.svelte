<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { deckId } from '$lib/deck-options';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { followingState } from '$lib/following.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import DeckPicker from '$lib/components/common/DeckPicker.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import FollowedDecks from '$lib/components/following/FollowedDecks.svelte';
	import FollowedPlayers from '$lib/components/following/FollowedPlayers.svelte';
	import type { Registry } from '$api-registry/schema';

	type Following = Registry['following.following.index']['types']['response']['data'];
	type Person = Registry['search.search.index']['types']['response']['data']['players'][number];

	/** Who the reader is, and the decks and the people they keep an eye on. */
	let following = $state.raw<Following | null>(null);
	let failed = $state(false);

	const scoped = createScopedListQuery();
	const query = scoped.query;
	const filters = $derived(deckFilters(query));

	$effect(() => {
		void followingState.load();
	});
	$effect(() => {
		if (scoped.ready) void load(query.param);
	});

	async function load(q: string) {
		const [result, error] = await api.request('following.following.index', { query: { q } }).safe();
		if (q !== query.param) return;
		failed = Boolean(error);
		if (!error) following = result.data;
	}

	/** Every change is read back whole: the figures of what was added come with it. */
	async function change(saved: Promise<boolean>) {
		if (await saved) await load(query.param);
	}

	async function findPeople(text: string): Promise<Person[]> {
		if (text.trim().length < 2) return [];
		const [result, error] = await api.request('search.search.index', { query: { text } }).safe();
		return error ? [] : result.data.players;
	}
	const personLabel = (person: Person) =>
		m.following_person({ name: person.name, entries: person.entries });
</script>

{#snippet personPicker(label: string, choose: (id: number) => Promise<boolean>)}
	<!-- Emptied after each choice, which moves into the list above it. -->
	<div class="max-w-md">
		<Autocomplete
			selected={[] as Person[]}
			fetcher={findPeople}
			getId={(person) => person.id}
			getLabel={personLabel}
			{label}
			placeholder={m.following_find_person()}
			single
			onchange={([person]) => {
				if (person) void change(choose(person.id));
			}}
		/>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.following_title()} subtitle={m.following_subtitle()} />

	<FilterBar {filters} {query} windows />

	{#if failed}
		<StateMessage state="error" />
	{:else if !following}
		<Skeleton class="h-72 w-full rounded-lg" />
	{:else}
		<section class="flex flex-col gap-2">
			<h2 class="font-display text-lg font-semibold">{m.following_me_title()}</h2>
			{#if following.me}
				<FollowedPlayers
					players={[following.me]}
					me={following.me.id}
					onremove={() => change(followingState.claim(null))}
				/>
			{:else}
				<p class="max-w-[75ch] text-sm text-muted-foreground">{m.following_me_note()}</p>
				{@render personPicker(m.following_me_find(), (id) => followingState.claim(id))}
			{/if}
		</section>

		<div class="grid items-start gap-x-6 gap-y-6 lg:grid-cols-2">
			<section class="flex min-w-0 flex-col gap-2">
				<h2 class="font-display text-lg font-semibold">{m.following_decks_title()}</h2>
				{#if following.decks.length > 0}
					<FollowedDecks
						decks={following.decks}
						onremove={(deck) => change(followingState.followDeck(deck, false))}
					/>
				{/if}
				<DeckPicker
					label={m.following_add_deck()}
					placeholder={m.following_add_deck()}
					q={query.param}
					value={null}
					exclude={following.decks.map(deckId)}
					onchange={(deck) => {
						if (deck) void change(followingState.followDeck(deck, true));
					}}
					class="max-w-md"
				/>
			</section>

			<section class="flex min-w-0 flex-col gap-2">
				<h2 class="font-display text-lg font-semibold">{m.following_players_title()}</h2>
				{#if following.players.length > 0}
					<FollowedPlayers
						players={following.players}
						onremove={(player) => change(followingState.followPlayer(player.id, false))}
					/>
				{/if}
				{@render personPicker(m.following_add_player(), (id) =>
					followingState.followPlayer(id, true)
				)}
			</section>
		</div>

		<section
			class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"
		>
			<div class="max-w-[60ch] min-w-0">
				<h2 class="font-display text-lg font-semibold">{m.following_mail_title()}</h2>
				<p class="text-sm text-muted-foreground">
					{following.weeklyMail ? m.following_mail_on() : m.following_mail_note()}
				</p>
			</div>
			<Button
				variant={following.weeklyMail ? 'outline' : 'primary'}
				onclick={() => change(followingState.setWeeklyMail(!following?.weeklyMail))}
			>
				{following.weeklyMail ? m.following_mail_stop() : m.following_mail_start()}
			</Button>
		</section>
	{/if}
</div>
