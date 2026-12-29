<script lang="ts">
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { getLocale } from '$lib/paraglide/runtime';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import {
		errorOf,
		loanName,
		loanPeople,
		LOCALE_LABELS,
		type Counterpart
	} from '$lib/collection.svelte';
	import { ownedClass } from '$lib/owned.svelte';
	import { authState } from '$lib/auth.svelte';
	import { toastState } from '$lib/toast.svelte';
	import type { Registry } from '$api-registry/schema';

	type Holding = Registry['collection.collection.for_card']['types']['response']['data'];
	type Row = Holding['rows'][number];

	/**
	 * `refresh` is a number the parent bumps after it changes a count, which is
	 * how this reloads without the two of them sharing a store for one panel.
	 */
	let { cardId, refresh = 0 }: { cardId: number; refresh?: number } = $props();

	let holding = $state<Holding | null>(null);
	let busy = $state(false);

	let lending = $state<Row | null>(null);
	/** An address reaches whoever has an account under it; a name is a note to oneself. */
	let byAddress = $state(true);
	let written = $state('');
	/** Somebody lent to before, taken from the suggestions instead of written again. */
	let known = $state<Counterpart | null>(null);
	let lentBefore = $state<Counterpart[]>([]);
	let howMany = $state(1);
	let dueOn = $state('');
	let lendError = $state<string | null>(null);

	const day = (iso: string) =>
		new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short' }).format(
			new Date(`${iso}T12:00:00`)
		);

	async function load() {
		const [result, error] = await api
			.request('collection.collection.for_card', { params: { id: String(cardId) } })
			.safe();
		holding = error ? null : result.data;
	}

	/*
	 * Nothing to ask for without an account: "your copies" describes a person,
	 * and the panel renders nothing at all rather than an empty one. The ask
	 * itself is made once, next to the control that counts them.
	 */
	$effect(() => {
		void cardId;
		void refresh;
		if (!authState.isAuthenticated) {
			holding = null;
			return;
		}
		load();
	});

	async function markReturned(loanId: number) {
		busy = true;
		const [, error] = await api
			.request('loans.loans.returned', { params: { id: String(loanId) } })
			.safe();
		busy = false;
		if (error) toastState.error(errorOf(error) ?? m.common_error_generic());
		await load();
	}

	function openLending(row: Row) {
		lending = row;
		written = '';
		known = null;
		howMany = 1;
		dueOn = '';
		lendError = null;
		void loanPeople().then((people) => {
			lentBefore = people.filter((person) => person.direction === 'out' && person.name !== null);
		});
	}

	const SUGGESTED = 5;
	const suggestions = $derived.by(() => {
		const typed = written.trim().toLowerCase();
		return lentBefore
			.filter((person) => person.name?.toLowerCase().includes(typed))
			.slice(0, SUGGESTED);
	});

	function borrower() {
		if (known) return { sameAsLoan: known.lastLoanId };
		return byAddress ? { borrowerEmail: written.trim() } : { borrowerName: written.trim() };
	}

	async function lend() {
		if (!lending) return;
		lendError = null;
		busy = true;
		const [, error] = await api
			.request('loans.loans.store', {
				body: {
					collectionItemId: lending.itemId,
					...borrower(),
					quantity: howMany,
					dueOn: dueOn || null
				}
			})
			.safe();
		busy = false;

		if (error) {
			lendError = errorOf(error) ?? m.common_error_generic();
			return;
		}

		lending = null;
		await load();
	}
</script>

{#if holding}
	<div class="flex flex-col gap-3 border-t border-border pt-3 sm:col-span-2">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h3 class="text-sm font-semibold">{m.holding_title()}</h3>
			<!-- The three numbers somebody actually asks for, in one line: what I
				 have, what is out, and what I could hand over today. -->
			<span class="text-xs text-muted-foreground">
				{m.holding_summary({
					total: holding.total,
					lent: holding.lent,
					available: holding.available
				})}
			</span>
		</div>

		{#if holding.rows.length === 0}
			<p class="text-xs text-muted-foreground">{m.holding_none()}</p>
		{:else}
			<!-- Every version at once, so nothing has to be hunted for: the promo,
				 the prestige and the plain copy are three lines of the same list. -->
			<ul class="flex flex-col divide-y divide-border">
				{#each holding.rows as row (row.itemId)}
					<li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
						<span
							class="min-w-6 rounded border px-1.5 text-center text-xs font-semibold tabular-nums {ownedClass(
								row.quantity
							)}"
						>
							{row.quantity}
						</span>
						<span class="text-sm font-medium">{row.variantType}</span>
						<span class="text-xs text-muted-foreground">
							{row.set}
							{row.number}{#if row.locale}
								· {LOCALE_LABELS[row.locale] ?? row.locale}{/if}
						</span>

						{#if row.available > 0}
							<Button
								class="ml-auto"
								variant="outline"
								size="sm"
								disabled={busy}
								onclick={() => openLending(row)}
							>
								{#snippet leadingIcon()}
									<HandCoins class="size-4" aria-hidden="true" />
								{/snippet}
								{m.collection_lend()}
							</Button>
						{/if}

						{#if row.loans.length > 0}
							<ul class="w-full pl-8 text-xs text-muted-foreground">
								{#each row.loans as loan (loan.id)}
									<li class="flex items-center justify-between gap-2 py-0.5">
										<span class="inline-flex flex-wrap items-center gap-x-2">
											{m.holding_lent_to({ count: loan.quantity, name: loanName(loan.borrower) })}
											{#if loan.overdue}
												<span class="inline-flex items-center gap-1 font-medium text-warning">
													<TriangleAlert class="size-3.5" aria-hidden="true" />
													{m.loans_overdue()}
												</span>
											{:else if loan.dueOn}
												<span>{m.loans_due_on({ date: day(loan.dueOn) })}</span>
											{/if}
										</span>
										<button
											type="button"
											class="text-primary hover:underline disabled:opacity-50"
											disabled={busy}
											onclick={() => markReturned(loan.id)}
										>
											{m.loans_mark_returned()}
										</button>
									</li>
								{/each}
							</ul>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if holding.borrowed.length > 0}
			<!-- Somebody else's copies, on the card where the borrower looks for
				 them; no buttons, because only the lender records a return. -->
			<div class="flex flex-col gap-1 border-t border-border pt-2">
				<h4 class="text-xs font-semibold">{m.holding_borrowed_title()}</h4>
				<ul class="flex flex-col gap-0.5 text-xs text-muted-foreground">
					{#each holding.borrowed as loan (loan.id)}
						<li class="flex flex-wrap items-center gap-x-2">
							<span class="text-foreground">
								{m.holding_borrowed_from({ count: loan.quantity, name: loanName(loan.lender) })}
							</span>
							<span>{loan.variantType} · {loan.set} {loan.number}</span>
							{#if loan.overdue}
								<span class="inline-flex items-center gap-1 font-medium text-warning">
									<TriangleAlert class="size-3.5" aria-hidden="true" />
									{m.loans_overdue()}
								</span>
							{:else if loan.dueOn}
								<span>{m.loans_due_on({ date: day(loan.dueOn) })}</span>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
{/if}

{#if lending}
	<!-- m-auto for the reason in ReleaseDialog: Tailwind's reset zeroes the margin
		 the browser centres a modal dialog with. -->
	<dialog
		open
		class="fixed inset-0 z-60 m-auto w-[calc(100vw-2rem)] max-w-sm rounded-lg border border-border bg-card p-0 text-card-foreground"
	>
		<div class="flex flex-col gap-3 p-5">
			<h2 class="font-semibold">{m.collection_lend_title()}</h2>
			<p class="text-sm text-muted-foreground">
				{lending.variantType} · {m.collection_all_available({ quantity: lending.available })}
			</p>

			{#if known}
				<div class="flex flex-col gap-1">
					<span class="text-sm font-medium">{m.collection_lend_who()}</span>
					<span
						class="flex items-center gap-2 rounded-md border border-input bg-background py-1 pr-1 pl-3 text-sm"
					>
						<span class="min-w-0 flex-1 truncate">{known.name}</span>
						<button
							type="button"
							class="flex size-8 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
							aria-label={m.collection_lend_change()}
							onclick={() => (known = null)}
						>
							<X class="size-4" aria-hidden="true" />
						</button>
					</span>
				</div>
			{:else}
				<Segmented
					label={m.collection_lend_who()}
					segments={[
						{ id: 'address', label: m.collection_lend_by_address() },
						{ id: 'name', label: m.collection_lend_by_name() }
					]}
					value={byAddress ? 'address' : 'name'}
					onchange={(id) => (byAddress = id === 'address')}
				/>
				<Input
					label={m.collection_lend_who()}
					hint={byAddress ? m.collection_lend_address_hint() : m.collection_lend_name_hint()}
					type={byAddress ? 'email' : 'text'}
					autocomplete="off"
					bind:value={written}
				/>
				{#if suggestions.length > 0}
					<div class="flex flex-col gap-1">
						<span class="text-xs text-muted-foreground">{m.collection_lend_before()}</span>
						<ul class="flex flex-wrap gap-1.5">
							{#each suggestions as person (person.lastLoanId)}
								<li class="max-w-full">
									<button
										type="button"
										class="max-w-full truncate rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-accent"
										onclick={() => (known = person)}
									>
										{person.name}
									</button>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			{/if}

			<Input
				label={m.collection_quantity()}
				type="number"
				min="1"
				max={String(lending.available)}
				bind:value={howMany}
			/>

			<Input label={m.loans_due_label()} hint={m.loans_due_hint()} type="date" bind:value={dueOn} />

			{#if lendError}
				<p class="text-sm text-destructive">{lendError}</p>
			{/if}

			<div class="flex justify-end gap-2">
				<Button variant="outline" onclick={() => (lending = null)}>{m.common_cancel()}</Button>
				<Button onclick={lend} disabled={busy || (known === null && written.trim() === '')}>
					{m.collection_lend_submit()}
				</Button>
			</div>
		</div>
	</dialog>
{/if}
