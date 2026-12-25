<script lang="ts">
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import { encodeListQuery } from '$shared/list_query';
	import { currentWeekend } from '$lib/weekend';
	import type { ListQueryState } from '$lib/list-query.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import SectionHead from './SectionHead.svelte';
	import type { Registry } from '$api-registry/schema';

	type Pulse = Registry['weeks.weekly.pulse']['types']['response']['data'];

	/**
	 * Who won the last weekend, biggest event first, and with what.
	 *
	 * While the weekend is being played it asks again every few minutes, but only in a
	 * tab somebody is looking at.
	 */
	interface Props {
		query: ListQueryState;
		/** What the server already fetched, where it built the document. */
		initial: Pulse | null;
		limit?: number;
	}

	let { query, initial, limit = 8 }: Props = $props();

	const { day, live } = currentWeekend();

	/** Not by set, or the first Saturday of a release would be empty; the week is its own date. */
	const scopeQ = $derived(
		encodeListQuery({
			filters: query.filters.filter((filter) => filter.field !== 'date' && filter.field !== 'set'),
			sort: []
		})
	);

	// Layered over the prop: state seeded from it would freeze on the first answer.
	let fetched = $state.raw<Pulse | null>(null);
	const pulse = $derived(fetched ?? initial);
	const winners = $derived(pulse?.winners.slice(0, limit) ?? []);

	async function ask(q: string): Promise<Pulse | null> {
		const [result, error] = await api
			.request('weeks.weekly.pulse', { query: { q, week: day } })
			.safe();
		return error ? null : (result.data as Pulse);
	}

	$effect(() => {
		const asked = scopeQ;
		let current = true;
		void ask(asked).then((answer) => {
			// The scope can move while this is in flight; the newer question owns the state.
			if (current && answer) fetched = answer;
		});
		return () => {
			current = false;
		};
	});

	$effect(() => {
		if (!live) return;
		const refresh = async () => {
			if (document.hidden) return;
			const answer = await ask(scopeQ);
			if (answer) fetched = answer;
		};
		const timer = setInterval(refresh, REFRESH_MS);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
		};
	});

	const REFRESH_MS = 5 * 60 * 1000;
</script>

<section class="flex min-w-0 flex-col gap-1.5">
	<SectionHead
		title={m.home_weekend_title()}
		href={resolve('/weekly')}
		link={m.home_weekend_open()}
	/>
	<div class="overflow-hidden rounded-lg border border-border bg-card">
		{#if pulse && pulse.tournaments > 0}
			<p
				class="flex min-h-9 flex-wrap items-center gap-x-2 bg-muted px-3 py-1.5 text-[0.8125rem] text-muted-foreground tabular-nums"
			>
				{#if live}
					<span class="size-2 rounded-full bg-success" aria-hidden="true"></span>
				{/if}
				{m.home_weekend_summary({
					date: formatDate(pulse.weekend),
					tournaments: pulse.tournaments,
					entries: pulse.entries
				})}
			</p>
		{/if}
		<ul class="divide-y divide-border/60">
			{#each winners as winner (winner.tournamentId)}
				<li>
					<a
						href={resolve('/(site)/(public)/tournaments/[id]', { id: String(winner.tournamentId) })}
						class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
					>
						<DeckName
							leader={winner.leader}
							base={winner.base}
							aspect={winner.aspect}
							subtitle={false}
							class="min-w-0 flex-1"
						/>
						<span class="flex max-w-[50%] min-w-0 flex-col items-end leading-tight">
							<span class="max-w-full truncate text-sm font-medium">{winner.playerName}</span>
							<span
								class="flex max-w-full items-center gap-1.5 text-xs text-muted-foreground tabular-nums"
							>
								<CountryFlag country={winner.country} class="h-3 w-4" />
								<span class="truncate">{m.dashboard_players({ players: winner.players })}</span>
							</span>
						</span>
					</a>
				</li>
			{:else}
				<li class="px-3 py-6 text-sm text-muted-foreground">{m.weekend_nothing_yet()}</li>
			{/each}
		</ul>
	</div>
</section>
