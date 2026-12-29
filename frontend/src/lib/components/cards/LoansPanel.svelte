<script lang="ts">
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Calendar from '@lucide/svelte/icons/calendar';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { cardPicture } from '$lib/art';
	import { getLocale } from '$lib/paraglide/runtime';
	import { resolve } from '$lib/paths';
	import {
		errorOf,
		loanName,
		loanPeople,
		LOCALE_LABELS,
		type Counterpart
	} from '$lib/collection.svelte';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import { toastState } from '$lib/toast.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import type { Registry } from '$api-registry/schema';

	type Loan = Registry['loans.loans.index']['types']['response']['data'][number];

	/**
	 * `direction` is the side the catalog is showing: `out` under "Lent out",
	 * `in` under "Borrowed". `onchange` tells the catalog a loan moved, so the
	 * grid and the figures follow.
	 */
	let {
		direction,
		refresh = 0,
		onchange
	}: { direction: 'out' | 'in'; refresh?: number; onchange?: () => void } = $props();

	let people = $state<Counterpart[]>([]);
	let loans = $state<Loan[]>([]);
	let person = $state<Counterpart | null>(null);
	let history = $state(false);
	let busy = $state(false);

	/** The row with its inline form open, and which form. */
	let editing = $state<{ id: number; mode: 'return' | 'due' | 'disown' } | null>(null);
	let howMany = $state(1);
	let dueOn = $state('');

	const mine = $derived(people.filter((entry) => entry.direction === direction));

	async function load() {
		const [result, error] = await api
			.request('loans.loans.index', {
				query: {
					direction,
					status: history ? 'all' : 'open',
					...(person?.id ? { personId: person.id } : { personName: person?.name ?? undefined })
				}
			})
			.safe();
		loans = error ? [] : result.data;
	}

	async function loadPeople() {
		people = await loanPeople();
	}

	// A person picked under one direction means nothing under the other. Ahead
	// of the loads, so a switch asks once, for everyone, rather than twice.
	$effect(() => {
		void direction;
		person = null;
		editing = null;
	});

	$effect(() => {
		void refresh;
		void direction;
		void loadPeople();
	});

	$effect(() => {
		void refresh;
		void direction;
		void history;
		void person;
		void load();
	});

	const day = (iso: string) =>
		new Intl.DateTimeFormat(getLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));

	const daysOut = (iso: string) =>
		Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));

	async function returned(loan: Loan, quantity?: number) {
		busy = true;
		const [, error] = await api
			.request('loans.loans.returned', {
				params: { id: String(loan.id) },
				body: quantity === undefined ? {} : { quantity }
			})
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		editing = null;
		await Promise.all([load(), loadPeople()]);
		onchange?.();
	}

	/** Written down by somebody the reader does not know, or by mistake. */
	async function disown(loan: Loan) {
		busy = true;
		const [, error] = await api
			.request('loans.loans.disown', { params: { id: String(loan.id) } })
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		editing = null;
		await Promise.all([load(), loadPeople()]);
		onchange?.();
	}

	async function saveDue(loan: Loan, value: string | null) {
		busy = true;
		const [, error] = await api
			.request('loans.loans.update', {
				params: { id: String(loan.id) },
				body: { dueOn: value }
			})
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		editing = null;
		await Promise.all([load(), loadPeople()]);
		onchange?.();
	}

	const landscape = (loan: Loan) => loan.card?.type === 'Leader' || loan.card?.type === 'Base';

	function preview(loan: Loan, event: MouseEvent) {
		if (pointerState.coarse || !loan.card) return;
		cardPreviewState.show(
			{ name: loan.card.name, art: { front: loan.card.frontArt, back: loan.card.backArt } },
			event.clientX,
			event.clientY
		);
	}

	const chip = (on: boolean) =>
		`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
			on
				? 'border-primary bg-primary/10 text-primary'
				: 'border-border text-muted-foreground hover:text-foreground'
		}`;
</script>

<section class="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="text-sm font-semibold">{m.loans_panel_title()}</h2>
		<label class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
			<input type="checkbox" bind:checked={history} class="accent-primary" />
			{m.loans_show_history()}
		</label>
	</div>

	{#if mine.length > 0}
		<!-- The people one may be looking for, each with what is still out: the
			 history with one person is what a lender wants in front of them before
			 handing over another card. Scrolls inside itself, like the tabs. -->
		<div
			class="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
			role="group"
			aria-label={m.loans_people()}
		>
			<button
				type="button"
				class={chip(person === null)}
				aria-pressed={person === null}
				onclick={() => (person = null)}
			>
				{m.loans_everyone()}
			</button>
			{#each mine as entry (`${entry.id ?? entry.name}`)}
				{@const on = person !== null && person.id === entry.id && person.name === entry.name}
				<button
					type="button"
					class={chip(on)}
					aria-pressed={on}
					title={m.loans_person_history({ count: entry.loans })}
					onclick={() => (person = entry)}
				>
					{loanName(entry.name)}
					{#if entry.open > 0}
						<span class="tabular-nums opacity-70">{m.loans_person_open({ count: entry.open })}</span
						>
					{/if}
					{#if entry.overdue > 0}
						<TriangleAlert class="size-3.5 text-warning" aria-label={m.loans_overdue()} />
					{/if}
				</button>
			{/each}
		</div>
	{/if}

	{#if loans.length === 0}
		<p class="text-xs text-muted-foreground">{history ? m.loans_empty() : m.loans_none_open()}</p>
	{:else}
		<ul class="flex flex-col divide-y divide-border">
			{#each loans as loan (loan.id)}
				<li class="flex items-start gap-3 py-2">
					<!-- The printing that is out, not the card's default art: a borrower
						 hands back the hyperspace foil, and a picture of the plain one
						 invites the wrong copy. A fixed box, so the list does not jump as
						 the images arrive. -->
					{#if loan.card}
						<a
							href={resolve('/(site)/(public)/cards/[id]', { id: String(loan.card.id) })}
							class="shrink-0"
							onclick={() => cardPreviewState.hide()}
						>
							<img
								src={cardPicture(loan.card.frontArt)}
								alt={loan.card.name}
								loading="lazy"
								decoding="async"
								class="cursor-zoom-in rounded object-contain {landscape(loan)
									? 'aspect-7/5 w-20'
									: 'aspect-5/7 w-14'}"
								onmouseenter={(event) => preview(loan, event)}
								onmousemove={(event) =>
									!pointerState.coarse && cardPreviewState.move(event.clientX, event.clientY)}
								onmouseleave={() => !pointerState.coarse && cardPreviewState.hide()}
							/>
						</a>
					{/if}
					<div class="flex min-w-0 flex-1 flex-col gap-1.5">
						<div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
							<span
								class="min-w-6 rounded border border-border px-1.5 text-center text-xs font-semibold tabular-nums"
							>
								{loan.quantity}
							</span>
							{#if loan.card}
								<a
									href={resolve('/(site)/(public)/cards/[id]', { id: String(loan.card.id) })}
									class="min-w-0 truncate text-sm font-medium hover:underline"
								>
									{loan.card.name}
								</a>
							{/if}
							<span class="text-xs text-muted-foreground">
								{loan.variantType} · {loan.set}
								{loan.number}{#if loan.locale}
									· {LOCALE_LABELS[loan.locale] ?? loan.locale}{/if}
							</span>
						</div>

						<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
							<span>
								{loan.direction === 'out'
									? m.loans_to({ name: loanName(loan.borrower.name) })
									: m.loans_from({ name: loanName(loan.lender.name) })}
							</span>
							{#if loan.open}
								<span>{m.loans_days_out({ count: daysOut(loan.lentAt) })}</span>
								{#if loan.overdue}
									<span class="inline-flex items-center gap-1 font-medium text-warning">
										<TriangleAlert class="size-3.5" aria-hidden="true" />
										{m.loans_overdue()} · {m.loans_due_on({ date: day(loan.dueOn!) })}
									</span>
								{:else if loan.dueOn}
									<span class="inline-flex items-center gap-1">
										<Calendar class="size-3.5" aria-hidden="true" />
										{m.loans_due_on({ date: day(loan.dueOn) })}
									</span>
								{/if}
							{:else if loan.returnedAt}
								<span>{m.loans_returned({ date: day(loan.returnedAt) })}</span>
							{/if}
						</div>

						{#if loan.direction === 'in'}
							{#if editing?.id === loan.id && editing.mode === 'disown'}
								<p class="text-xs text-pretty text-muted-foreground">{m.loans_disown_note()}</p>
								<div class="flex flex-wrap items-center gap-2">
									<Button size="sm" disabled={busy} onclick={() => disown(loan)}>
										{m.loans_disown_confirm()}
									</Button>
									<Button size="sm" variant="ghost" onclick={() => (editing = null)}>
										{m.common_cancel()}
									</Button>
								</div>
							{:else}
								<button
									type="button"
									class="self-start text-xs text-primary hover:underline"
									onclick={() => (editing = { id: loan.id, mode: 'disown' })}
								>
									{m.loans_disown()}
								</button>
							{/if}
						{/if}

						{#if loan.open && loan.direction === 'out'}
							<!-- Only the lender records a return, for the reason given in
							 LoanManager.markReturned; the borrower can only say that it is not theirs. -->
							<div class="flex flex-wrap items-center gap-2">
								<Button size="sm" variant="outline" disabled={busy} onclick={() => returned(loan)}>
									{m.loans_mark_returned()}
								</Button>
								{#if loan.quantity > 1}
									<button
										type="button"
										class="text-xs text-primary hover:underline"
										onclick={() => {
											editing = { id: loan.id, mode: 'return' };
											howMany = 1;
										}}
									>
										{m.loans_return_some()}
									</button>
								{/if}
								<button
									type="button"
									class="text-xs text-primary hover:underline"
									onclick={() => {
										editing = { id: loan.id, mode: 'due' };
										dueOn = loan.dueOn ?? '';
									}}
								>
									{m.loans_change_due()}
								</button>
							</div>

							{#if editing?.id === loan.id && editing.mode === 'return'}
								<div class="flex flex-wrap items-end gap-2">
									<label class="flex flex-col gap-1 text-xs text-muted-foreground">
										{m.loans_return_how_many()}
										<input
											type="number"
											min="1"
											max={loan.quantity - 1}
											bind:value={howMany}
											class="h-8 w-20 rounded-md border border-input bg-background px-2 text-sm text-foreground"
										/>
									</label>
									<Button
										size="sm"
										disabled={busy || howMany < 1 || howMany > loan.quantity}
										onclick={() => returned(loan, howMany)}
									>
										{m.loans_return_submit()}
									</Button>
									<Button size="sm" variant="ghost" onclick={() => (editing = null)}>
										{m.common_cancel()}
									</Button>
								</div>
							{:else if editing?.id === loan.id && editing.mode === 'due'}
								<div class="flex flex-wrap items-end gap-2">
									<label class="flex flex-col gap-1 text-xs text-muted-foreground">
										{m.loans_due_label()}
										<input
											type="date"
											bind:value={dueOn}
											class="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
										/>
									</label>
									<Button size="sm" disabled={busy || !dueOn} onclick={() => saveDue(loan, dueOn)}>
										{m.loans_due_save()}
									</Button>
									{#if loan.dueOn}
										<Button
											size="sm"
											variant="ghost"
											disabled={busy}
											onclick={() => saveDue(loan, null)}
										>
											{m.loans_due_clear()}
										</Button>
									{/if}
									<Button size="sm" variant="ghost" onclick={() => (editing = null)}>
										{m.common_cancel()}
									</Button>
								</div>
							{/if}
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>
