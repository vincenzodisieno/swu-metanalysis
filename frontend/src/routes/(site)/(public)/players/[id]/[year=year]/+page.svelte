<script lang="ts">
	import Link from '@lucide/svelte/icons/link';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { archetypePath } from '$lib/archetype';
	import { cardArtState } from '$lib/cards.svelte';
	import { copyText } from '$lib/deck-export';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { handOver, pictureFile } from '$lib/pictures';
	import { aheadSentence, finishOf, yearFigures } from '$lib/player-year';
	import { toastState } from '$lib/toast.svelte';
	import { track } from '$lib/usage';
	import { formatDate } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { PageProps } from './$types';

	/** One player's year, made to be shown around: the picture first, then what is on it. */
	let { data }: PageProps = $props();

	const told = $derived(data.told);
	const ahead = $derived(told && aheadSentence(told));
	const profile = $derived(
		told && resolve('/(site)/(public)/players/[id]', { id: String(told.player.id) })
	);
	const landing = $derived(resolve('/(site)/(public)/[year=year]', { year: String(data.year) }));

	$effect(() => {
		cardArtState.load();
	});

	let sharing = $state(false);

	async function share() {
		sharing = true;
		track('year_shared', { detail: 'picture' });
		try {
			await handOver([await pictureFile(data.picture, `${data.name}-${data.year}.jpg`)]);
		} catch {
			toastState.error(m.common_error_generic());
		}
		sharing = false;
	}

	async function copyLink() {
		track('year_shared', { detail: 'link' });
		const copied = await copyText(window.location.href);
		if (copied) toastState.success(m.deck_export_copied());
		else toastState.error(m.common_error_generic());
	}
</script>

<!-- Made for whoever it is about: a search for their name should find their results. -->
<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.year_title({ year: data.year, name: data.name })}
		subtitle={told ? m.year_subtitle() : undefined}
		back={landing}
		backLabel={m.year_another()}
		help={[
			{ label: m.year_help_titles(), note: m.year_help_titles_note() },
			{ label: m.year_best(), note: m.year_help_best_note() },
			{ label: m.year_help_ahead(), note: m.year_help_ahead_note() }
		]}
	/>

	{#if !told}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-center text-muted-foreground">
			{m.year_empty({ year: data.year, name: data.name })}
		</p>
	{:else}
		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
			<div class="flex flex-col gap-3">
				<img
					src={data.picture}
					alt={m.year_picture_alt({ year: data.year, name: data.name })}
					width="1080"
					height="1350"
					class="h-auto w-full rounded-lg bg-muted"
				/>
				<div class="grid grid-cols-2 gap-2">
					<Button onclick={share} disabled={sharing}>
						<Share2 class="size-4" aria-hidden="true" />
						{m.year_share()}
					</Button>
					<Button variant="outline" onclick={copyLink}>
						<Link class="size-4" aria-hidden="true" />
						{m.year_copy_link()}
					</Button>
				</div>
			</div>

			<div class="flex min-w-0 flex-col gap-5">
				<dl class="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
					{#each yearFigures(told) as { value, label } (label)}
						<div class="flex flex-col-reverse">
							<dt class="text-sm text-muted-foreground">{label}</dt>
							<dd class="font-display text-4xl leading-10 font-semibold tabular-nums">{value}</dd>
						</div>
					{/each}
				</dl>
				{#if ahead}<p class="text-lg text-balance">{ahead}</p>{/if}

				<ul class="divide-y divide-border/60 rounded-lg border border-border bg-card">
					{#if told.best}
						<li class="flex flex-col gap-1 px-4 py-3">
							<span class="text-sm text-muted-foreground">{m.year_best()}</span>
							<a
								class="flex flex-wrap items-baseline gap-x-3 hover:underline"
								href={resolve('/(site)/(public)/entries/[id]', { id: String(told.best.entryId) })}
							>
								<span class="font-display text-xl font-semibold tabular-nums">
									{finishOf(told.best)}
								</span>
								<span class="inline-flex flex-wrap items-center gap-x-1.5 text-sm">
									{told.best.type}
									<CountryFlag country={told.best.country} />
									{told.best.country}, {formatDate(told.best.date)}
								</span>
							</a>
						</li>
					{/if}
					{#if told.deck}
						{@const { leader, base, aspect, events } = told.deck}
						<li class="flex flex-col gap-1.5 px-4 py-3">
							<span class="text-sm text-muted-foreground">{m.year_deck()}</span>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- archetypePath() already resolves; the rule cannot see through the call -->
							<a class="flex items-center gap-3" href={archetypePath(leader, base)}>
								<DeckName {leader} {base} {aspect} class="min-w-0 flex-1" />
								<span class="shrink-0 text-sm tabular-nums">
									{events === 1 ? m.year_deck_event() : m.year_deck_events({ count: events })}
								</span>
							</a>
						</li>
					{/if}
					{#if told.beaten}
						{@const { leader, base, aspect, wins } = told.beaten}
						<li class="flex flex-col gap-1.5 px-4 py-3">
							<span class="text-sm text-muted-foreground">{m.year_beaten()}</span>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- archetypePath() already resolves; the rule cannot see through the call -->
							<a class="flex items-center gap-3" href={archetypePath(leader, base)}>
								<DeckName {leader} {base} {aspect} class="min-w-0 flex-1" />
								<span class="shrink-0 text-sm tabular-nums">
									{m.year_beaten_wins({ count: wins })}
								</span>
							</a>
						</li>
					{/if}
				</ul>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
				<a class="w-fit text-sm text-primary hover:underline" href={profile}>{m.year_profile()}</a>
			</div>
		</div>
	{/if}
</div>
