<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import X from '@lucide/svelte/icons/x';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { deckColour } from '$lib/leader-colours';
	import { leaderParts } from '$lib/archetype';
	import { deckId } from '$lib/deck-options';
	import { facetsState } from '$lib/facets.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import DeckPicker from '$lib/components/common/DeckPicker.svelte';
	import OptionList from '$lib/components/common/OptionList.svelte';
	import Popover from '$lib/components/common/Popover.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { keyOf, type ExpectedField } from './expected-field.svelte';
	import { decimal, percent } from '$lib/figures';

	/** The tournament somebody expects: which decks, and how much of the room each is. */
	interface Props {
		field: ExpectedField;
		/** The encoded scope the decks on offer are read from. */
		q: string;
		/** A country in the filter bar, which narrows the matchups as well. */
		scopeCountry: string;
		onworld: () => void;
	}

	let { field, q, scopeCountry, onworld }: Props = $props();

	const report = $derived(field.report);
	const named = $derived(report?.field ?? []);

	/** On a phone the ten rows would stand between the reader and every answer. */
	let open = $state(false);

	const countries = $derived([
		{ value: '', label: m.prepare_field_country_placeholder() },
		...facetsState.countries
	]);

	/**
	 * What an added deck starts at: somebody adding one by hand expects to meet it more
	 * than the scope says, or it would already be among the named ones.
	 */
	const ADDED_WEIGHT = 5;
	const STEP = 1;
</script>

{#snippet stepper(weight: number, label: string, onset: (value: number) => void)}
	<span class="flex h-9 shrink-0 items-center rounded-md border border-border">
		<button
			type="button"
			class="flex h-full w-8 items-center justify-center text-muted-foreground hover:text-foreground"
			aria-label={m.prepare_less({ deck: label })}
			onclick={() => onset(weight - STEP)}
		>
			<Minus class="size-3.5" aria-hidden="true" />
		</button>
		<input
			type="text"
			inputmode="decimal"
			class="h-full w-10 bg-transparent text-center text-base font-medium tabular-nums outline-none focus:bg-accent sm:text-sm"
			value={weight}
			aria-label={m.prepare_field_weight({ deck: label })}
			onchange={(event) => onset(Number(event.currentTarget.value.replace(',', '.')))}
		/>
		<button
			type="button"
			class="flex h-full w-8 items-center justify-center text-muted-foreground hover:text-foreground"
			aria-label={m.prepare_more({ deck: label })}
			onclick={() => onset(weight + STEP)}
		>
			<Plus class="size-3.5" aria-hidden="true" />
		</button>
	</span>
{/snippet}

<section class="flex min-w-0 flex-col gap-2">
	<div class="flex min-h-9 items-center justify-between gap-2">
		<h2 class="font-display text-lg font-semibold">{m.prepare_field_title()}</h2>
		{#if field.spec}
			<button
				type="button"
				class="inline-flex min-h-9 items-center gap-1.5 text-sm text-primary hover:underline"
				onclick={field.reset}
			>
				<RotateCcw class="size-3.5" aria-hidden="true" />
				{m.prepare_field_reset()}
			</button>
		{/if}
	</div>

	{#if report}
		<!-- The whole room in one line: each deck as wide as its share. -->
		<div class="flex h-3 gap-px overflow-hidden rounded-full bg-muted" aria-hidden="true">
			{#each named as deck (keyOf(deck))}
				<span class="h-full {aspectDot(deckColour(deck))}" style="width: {deck.weight}%"></span>
			{/each}
		</div>
		<button
			type="button"
			class="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 text-left text-sm lg:hidden"
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			<span class="min-w-0 truncate">
				{#if named.length === 0}
					{m.prepare_field_rest({ decks: report.rest.decks })}
				{:else}
					{named
						.slice(0, 3)
						.map((deck) => `${leaderParts(deck.leader).character} ${percent(deck.weight, 0)}`)
						.join(', ')}
				{/if}
			</span>
			<span class="flex shrink-0 items-center gap-1 text-primary">
				{open ? m.prepare_field_close() : m.prepare_field_edit()}
				<ChevronDown
					class="size-4 transition-transform {open ? 'rotate-180' : ''}"
					aria-hidden="true"
				/>
			</span>
		</button>
	{/if}

	<div class="flex-col gap-3 lg:flex {open ? 'flex' : 'hidden'}">
		<Popover title={m.prepare_field_country()} class="w-64">
			{#snippet trigger({ open: expanded, toggle })}
				<button
					type="button"
					class="inline-flex h-10 max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm hover:border-muted-foreground/50 sm:h-9"
					aria-expanded={expanded}
					onclick={toggle}
				>
					<MapPin class="size-4 shrink-0 opacity-60" aria-hidden="true" />
					<span class="text-muted-foreground">{m.prepare_field_country()}</span>
					<span class="truncate font-medium">
						{field.country ?? m.prepare_field_country_placeholder()}
					</span>
					<ChevronDown class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
				</button>
			{/snippet}
			{#snippet children({ close })}
				<OptionList
					options={countries}
					selected={[field.country ?? '']}
					onpick={([next]) => {
						close();
						field.chooseCountry(next || null);
					}}
				/>
			{/snippet}
		</Popover>

		{#if scopeCountry}
			<p class="text-sm text-warning">
				{m.prepare_field_country_scoped({ country: scopeCountry })}
				<button type="button" class="font-medium underline" onclick={onworld}>
					{m.prepare_field_country_world()}
				</button>
			</p>
		{:else if report && field.country}
			<p class="text-sm text-pretty text-muted-foreground">
				{report.source.entries === 0
					? m.prepare_field_country_empty({ country: field.country })
					: m.prepare_field_country_short({
							country: field.country,
							entries: report.source.entries
						})}
			</p>
		{/if}

		<div class="rounded-lg border border-border bg-card">
			{#if !report}
				{#each { length: 8 }, row (row)}
					<div class="px-3 py-1.5"><Skeleton class="h-9 w-full" /></div>
				{/each}
			{:else}
				<ul class="divide-y divide-border/60">
					{#each named as deck (keyOf(deck))}
						{@const given = field.givenWeight(deck)}
						<li class="flex items-center gap-1.5 py-1.5 pr-1 pl-3">
							<span class="flex min-w-0 flex-1 flex-col">
								<DeckName
									leader={deck.leader}
									base={deck.base}
									aspect={deck.aspect}
									subtitle={false}
									size="sm"
								/>
								{#if !deck.known}
									<span class="text-xs text-warning">{m.prepare_field_unknown()}</span>
								{:else if Math.abs(given - deck.weight) >= 0.1}
									<span class="text-xs text-muted-foreground tabular-nums">
										{m.prepare_field_scaled({ weight: decimal(deck.weight) })}
									</span>
								{/if}
							</span>
							{@render stepper(given, deck.label, (value) => field.setWeight(deck, value))}
							<button
								type="button"
								class="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
								aria-label={m.prepare_field_remove({ deck: deck.label })}
								onclick={() => field.setWeight(deck, 0)}
							>
								<X class="size-4" aria-hidden="true" />
							</button>
						</li>
					{/each}
					<li class="px-3 py-2">
						<label class="flex min-h-9 items-center gap-2.5 text-sm">
							<input
								type="checkbox"
								class="size-4 accent-primary"
								checked={report.rest.included}
								onchange={field.toggleRest}
							/>
							<span class="flex-1">{m.prepare_field_rest({ decks: report.rest.decks })}</span>
							<span class="font-medium tabular-nums">{percent(report.rest.weight, 0)}</span>
						</label>
					</li>
				</ul>
				<div class="border-t border-border p-2">
					<DeckPicker
						label={m.prepare_field_add()}
						placeholder={m.prepare_field_add()}
						{q}
						value={null}
						exclude={named.map(deckId)}
						onchange={(deck) => deck && field.setWeight(deck, ADDED_WEIGHT)}
					/>
				</div>
			{/if}
		</div>

		{#if field.excluded.length > 0}
			<div class="flex flex-wrap items-center gap-1.5 text-sm">
				<span class="text-muted-foreground">{m.prepare_field_excluded()}</span>
				{#each field.excluded as deck (keyOf(deck))}
					<button
						type="button"
						class="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:bg-accent"
						aria-label={m.prepare_field_restore({ deck: `${deck.leader} · ${deck.base}` })}
						onclick={() => field.restore(deck)}
					>
						<RotateCcw class="size-3" aria-hidden="true" />
						{leaderParts(deck.leader).character} · {deck.base}
					</button>
				{/each}
			</div>
		{/if}
	</div>
</section>
