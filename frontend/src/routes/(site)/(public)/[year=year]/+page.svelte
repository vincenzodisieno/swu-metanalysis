<script lang="ts">
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { goto } from '$app/navigation';
	import { followingState } from '$lib/following.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { findPeople, personLabel, type Person } from '$lib/people';
	import { formatCount } from '$lib/utils';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { PageProps } from './$types';

	/** The address to pass around: whoever arrives looks up their own name. */
	let { data }: PageProps = $props();

	const year = $derived(data.overview.year);
	const everybody = $derived([
		{ value: data.overview.players, label: m.year_landing_players() },
		{ value: data.overview.events, label: m.year_landing_events() },
		{ value: data.overview.matches, label: m.year_landing_matches() },
		{ value: data.overview.countries, label: m.year_landing_countries() }
	]);

	$effect(() => {
		void followingState.load();
	});

	const yearOf = (id: number) =>
		resolve('/(site)/(public)/players/[id]/[year=year]', { id: String(id), year: String(year) });
</script>

<div class="flex flex-col gap-6">
	<PageTitle
		title={m.year_landing_title({ year })}
		subtitle={m.year_landing_subtitle()}
		icon={Sparkles}
	/>

	<div class="flex max-w-md flex-col gap-3">
		{#if followingState.playerId !== null}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- yearOf() resolves -->
			<Button size="lg" href={yearOf(followingState.playerId)}>
				{m.year_landing_mine({ year })}
			</Button>
		{/if}
		<Autocomplete
			selected={[] as Person[]}
			fetcher={findPeople}
			getId={(person) => person.id}
			getLabel={personLabel}
			label={m.year_landing_find()}
			placeholder={m.following_find_person()}
			single
			onchange={([person]) => {
				if (person) void goto(yearOf(person.id));
			}}
		/>
		<p class="text-sm text-muted-foreground">{m.year_landing_missing()}</p>
	</div>

	<section class="flex flex-col gap-3">
		<h2 class="font-display text-lg font-semibold">{m.year_landing_everybody({ year })}</h2>
		<dl class="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-12">
			{#each everybody as { value, label } (label)}
				<div class="flex flex-col-reverse">
					<dt class="text-sm text-muted-foreground">{label}</dt>
					<dd class="font-display text-4xl leading-10 font-semibold tabular-nums">
						{formatCount(value)}
					</dd>
				</div>
			{/each}
		</dl>
	</section>
</div>
