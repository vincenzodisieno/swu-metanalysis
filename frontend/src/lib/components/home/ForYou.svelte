<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { createServerSeed } from '$lib/ssr';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import FollowedDecks from '$lib/components/following/FollowedDecks.svelte';
	import FollowedPlayers from '$lib/components/following/FollowedPlayers.svelte';
	import SectionHead from './SectionHead.svelte';
	import type { Registry } from '$api-registry/schema';

	type Following = Registry['following.following.index']['types']['response']['data'];

	/**
	 * What the reader follows, at the top of the first page they open. Absent for whoever
	 * has no account; one line for whoever has one and follows nothing yet.
	 */
	interface Props {
		/** Null until the page knows its scope. */
		q: string | null;
		/** What the server already read, and the scope it read it under. */
		initial: Following | null;
		initialQ: string | null;
	}

	let { q, initial, initialQ }: Props = $props();

	const seed = untrack(() => createServerSeed(initial === null ? null : initialQ));
	/** From the page and not from authState, which the server never fills: drawn there, the
	 * section does not push the rest of the page down when it arrives. */
	const reader = $derived(page.data.user as { isGuest: boolean } | null);
	const hasOwn = $derived(reader !== null && !reader.isGuest);

	// Layered over the prop: state seeded from it would freeze on the first answer.
	let fetched = $state.raw<Following | null>(null);
	let failed = $state(false);
	const following = $derived(hasOwn ? (fetched ?? initial) : null);

	$effect(() => {
		if (!hasOwn || q === null || seed.covers(q)) return;
		const asked = q;
		let current = true;
		api
			.request('following.following.index', { query: { q: asked } })
			.safe()
			.then(([result, error]) => {
				if (!current) return;
				failed = Boolean(error);
				if (!error) fetched = result.data;
			});
		return () => {
			current = false;
		};
	});

	const people = $derived(
		following ? [...(following.me ? [following.me] : []), ...following.players] : []
	);
	const decks = $derived(following?.decks ?? []);
</script>

{#if hasOwn && !(failed && !following)}
	<section class="flex min-w-0 flex-col gap-1.5">
		<SectionHead
			title={m.following_for_you()}
			href={resolve('/following')}
			link={m.following_manage()}
		/>
		{#if !following}
			<Skeleton class="h-28 w-full rounded-lg" />
		{:else if people.length === 0 && decks.length === 0}
			<p class="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
				{m.following_nothing()}
			</p>
		{:else}
			<div
				class="grid items-start gap-x-6 gap-y-3 {people.length > 0 && decks.length > 0
					? 'lg:grid-cols-2'
					: ''}"
			>
				{#if decks.length > 0}<FollowedDecks {decks} />{/if}
				{#if people.length > 0}
					<FollowedPlayers players={people} me={following.me?.id ?? null} />
				{/if}
			</div>
		{/if}
	</section>
{/if}
