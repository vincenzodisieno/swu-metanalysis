<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import type { CardType } from '$lib/cards.svelte';
	import {
		CARD_LOCALES,
		LOCALE_LABELS,
		errorOf,
		people,
		printingLabel,
		printingsOf,
		searchCards,
		type CardLocale,
		type CardOption,
		type CollectionEntry,
		type PersonOption,
		type PrintingOption
	} from '$lib/collection.svelte';
	import { toastState } from '$lib/toast.svelte';

	let items = $state<CollectionEntry[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	type Option = { value: string; label: string };

	const localeOptions: Option[] = CARD_LOCALES.map((value) => ({
		value,
		label: LOCALE_LABELS[value] ?? value
	}));

	let picked = $state<CardOption[]>([]);
	let printings = $state<PrintingOption[]>([]);
	let pickedPrinting = $state<PrintingOption[]>([]);
	let locale = $state<CardLocale>('en');
	let quantity = $state(1);
	let adding = $state(false);
	let formError = $state<string | null>(null);

	let removing = $state<CollectionEntry | null>(null);
	let lending = $state<CollectionEntry | null>(null);
	let borrowerMember = $state<PersonOption[]>([]);
	let borrowerName = $state('');
	/** A member of the site, or somebody who never wanted an account. */
	let borrowerIsMember = $state(true);
	let lendQuantity = $state(1);
	let lendError = $state<string | null>(null);
	let sending = $state(false);

	async function load() {
		const [result, error] = await api.request('collection.collection.index', {}).safe();
		loading = false;
		loadError = error !== null;
		items = error ? [] : result.data;
	}

	$effect(() => {
		load();
	});

	/*
	 * The printings arrive only once a card is chosen, and the first one is
	 * preselected: most people own the plain copy, and the ones who own the
	 * promo are exactly the ones who will look at this list.
	 */
	async function loadPrintings() {
		const card = picked[0];
		printings = card ? await printingsOf(card.id) : [];
		pickedPrinting = printings.length > 0 ? [printings[0]] : [];
	}

	async function add() {
		formError = null;
		if (pickedPrinting.length === 0) return;

		adding = true;
		const [, error] = await api
			.request('collection.collection.store', {
				body: { cardVariantId: pickedPrinting[0].id, locale, quantity }
			})
			.safe();
		adding = false;

		if (error) {
			formError = errorOf(error) ?? m.common_error_generic();
			return;
		}

		picked = [];
		printings = [];
		pickedPrinting = [];
		quantity = 1;
		await load();
	}

	async function remove(entry: CollectionEntry) {
		const [, error] = await api
			.request('collection.collection.destroy', { params: { id: String(entry.id) } })
			.safe();
		if (error) toastState.error(errorOf(error) ?? m.common_error_generic());
		await load();
	}

	async function lend() {
		if (!lending) return;
		lendError = null;
		sending = true;
		const [, error] = await api
			.request('loans.loans.store', {
				body: {
					collectionItemId: lending.id,
					...(borrowerIsMember
						? { borrowerId: borrowerMember[0]?.id }
						: { borrowerName: borrowerName.trim() }),
					quantity: lendQuantity
				}
			})
			.safe();
		sending = false;

		if (error) {
			lendError = errorOf(error) ?? m.common_error_generic();
			return;
		}

		lending = null;
		borrowerMember = [];
		borrowerName = '';
		lendQuantity = 1;
		await load();
	}
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.collection_title()} subtitle={m.collection_subtitle()} />

	<Card>
		<h2 class="font-semibold">{m.collection_add_title()}</h2>
		<!-- One column on a phone, three where there is room: four controls in a
			 row is what pushes a form off a 390px screen. -->
		<div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			<div class="sm:col-span-2 lg:col-span-2">
				<Autocomplete
					label={m.collection_card()}
					single
					bind:selected={picked}
					fetcher={searchCards}
					getId={(card) => card.id}
					getLabel={(card) => (card.subtitle ? `${card.name} — ${card.subtitle}` : card.name)}
					onchange={() => loadPrintings()}
				/>
			</div>

			<!-- Autocomplete rather than a native select, the way every other fixed
				 list in the app is offered: two kinds of picker for the same job is
				 two things to learn. -->
			<Autocomplete
				label={m.collection_language()}
				single
				selected={[{ value: locale, label: LOCALE_LABELS[locale] ?? locale }]}
				fetcher={async () => localeOptions}
				getId={(option: Option) => option.value}
				getLabel={(option: Option) => option.label}
				onchange={(chosen: Option[]) => (locale = (chosen.at(-1)?.value ?? 'en') as CardLocale)}
			/>

			<!-- The printing, not a finish: `Weekly Play` is the tournament promo and
				 the catalog already knows it exists, which a four-word enum did not. -->
			<Autocomplete
				label={m.collection_printing()}
				single
				hint={picked.length === 0 ? m.collection_printing_hint() : undefined}
				bind:selected={pickedPrinting}
				fetcher={async () => printings}
				getId={(printing: PrintingOption) => printing.id}
				getLabel={printingLabel}
			/>

			<Input label={m.collection_quantity()} type="number" min="1" bind:value={quantity} />

			<div class="flex items-end">
				<Button fullWidth onclick={add} disabled={adding || pickedPrinting.length === 0}>
					{#snippet leadingIcon()}
						<Plus class="size-4" aria-hidden="true" />
					{/snippet}
					{m.collection_add()}
				</Button>
			</div>
		</div>

		{#if formError}
			<p class="mt-2 text-sm text-destructive">{formError}</p>
		{/if}
	</Card>

	{#if loading}
		<ul class="flex flex-col gap-3">
			{#each { length: 4 }, row (row)}
				<li><Card><Skeleton class="h-10 w-full" /></Card></li>
			{/each}
		</ul>
	{:else if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if items.length === 0}
		<Card><p class="text-sm text-muted-foreground">{m.collection_empty()}</p></Card>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each items as entry (entry.id)}
				<li>
					<Card>
						<div class="flex items-center gap-3">
							<CardImage
								name={entry.card?.name ?? ''}
								type={(entry.card?.type ?? 'Unit') as CardType}
								class="h-16 w-12 shrink-0 rounded bg-muted"
							/>

							<div class="min-w-0 flex-1">
								<p class="truncate font-medium">
									{entry.card?.name}
									{#if entry.card?.subtitle}
										<span class="text-muted-foreground">— {entry.card.subtitle}</span>
									{/if}
								</p>
								<p class="text-xs text-muted-foreground">
									{LOCALE_LABELS[entry.locale] ?? entry.locale} · {entry.variantType} ·
									{entry.set}
									{entry.number}
								</p>
								<p class="text-xs tabular-nums">
									{#if entry.lent > 0}
										{m.collection_available({
											available: entry.available,
											quantity: entry.quantity
										})} ·
										<span class="text-warning">
											{m.collection_lent_out({ lent: entry.lent })}
										</span>
									{:else}
										{m.collection_all_available({ quantity: entry.quantity })}
									{/if}
								</p>
							</div>

							<div class="flex shrink-0 flex-col gap-1 sm:flex-row">
								<Button
									variant="outline"
									size="sm"
									disabled={entry.available === 0}
									onclick={() => {
										lending = entry;
										lendQuantity = 1;
										lendError = null;
									}}
								>
									{#snippet leadingIcon()}
										<HandCoins class="size-4" aria-hidden="true" />
									{/snippet}
									{m.collection_lend()}
								</Button>
								<Button
									variant="ghost"
									size="icon"
									aria-label={m.collection_remove()}
									onclick={() => (removing = entry)}
								>
									<Trash2 class="size-4" aria-hidden="true" />
								</Button>
							</div>
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<ConfirmDialog
	open={removing !== null}
	title={m.collection_remove_confirm()}
	destructive
	onConfirm={() => {
		if (removing) remove(removing);
		removing = null;
	}}
	onCancel={() => (removing = null)}
/>

{#if lending}
	<!-- m-auto for the reason in ReleaseDialog: Tailwind's reset zeroes the margin
		 the browser centres a modal dialog with. -->
	<dialog
		open
		class="fixed inset-0 z-50 m-auto w-[calc(100vw-2rem)] max-w-sm rounded-lg border border-border bg-card p-0 text-card-foreground"
	>
		<div class="flex flex-col gap-3 p-5">
			<h2 class="font-semibold">{m.collection_lend_title()}</h2>
			<p class="text-sm text-muted-foreground">
				{lending.card?.name} · {m.collection_all_available({ quantity: lending.available })}
			</p>

			<!-- Two ways, because not everyone who borrows cards wants a login. A
				 member gets the loan on their own page; a name is just written down. -->
			<div class="flex gap-2">
				<Button
					variant={borrowerIsMember ? 'primary' : 'outline'}
					size="sm"
					onclick={() => (borrowerIsMember = true)}
				>
					{m.collection_lend_member()}
				</Button>
				<Button
					variant={borrowerIsMember ? 'outline' : 'primary'}
					size="sm"
					onclick={() => (borrowerIsMember = false)}
				>
					{m.collection_lend_outsider()}
				</Button>
			</div>

			{#if borrowerIsMember}
				<Autocomplete
					label={m.collection_lend_who()}
					single
					hint={m.collection_lend_member_hint()}
					bind:selected={borrowerMember}
					fetcher={async (search) => {
						const rows = await people();
						const needle = search.trim().toLowerCase();
						return rows.filter((row) => row.name.toLowerCase().includes(needle));
					}}
					getId={(row: PersonOption) => row.id}
					getLabel={(row: PersonOption) => row.name}
				/>
			{:else}
				<Input
					label={m.collection_lend_who()}
					hint={m.collection_lend_outsider_hint()}
					bind:value={borrowerName}
				/>
			{/if}
			<Input
				label={m.collection_quantity()}
				type="number"
				min="1"
				max={String(lending.available)}
				bind:value={lendQuantity}
			/>

			{#if lendError}
				<p class="text-sm text-destructive">{lendError}</p>
			{/if}

			<div class="flex justify-end gap-2">
				<Button variant="outline" onclick={() => (lending = null)}>{m.common_cancel()}</Button>
				<Button
					onclick={lend}
					disabled={sending ||
						(borrowerIsMember ? borrowerMember.length === 0 : borrowerName.trim() === '')}
				>
					{m.collection_lend_submit()}
				</Button>
			</div>
		</div>
	</dialog>
{/if}
