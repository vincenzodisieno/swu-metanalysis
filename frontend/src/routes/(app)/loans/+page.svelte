<script lang="ts">
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ArrowDownLeft from '@lucide/svelte/icons/arrow-down-left';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import {
		CARD_FINISH_LABELS,
		LOCALE_LABELS,
		errorOf,
		type LoanEntry
	} from '$lib/collection.svelte';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';

	let loans = $state<LoanEntry[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	async function load() {
		const [result, error] = await api.request('loans.loans.index', {}).safe();
		loading = false;
		loadError = error !== null;
		loans = error ? [] : result.data;
	}

	$effect(() => {
		load();
	});

	async function markReturned(loan: LoanEntry) {
		const [, error] = await api
			.request('loans.loans.returned', { params: { id: String(loan.id) } })
			.safe();
		if (error) toastState.error(errorOf(error) ?? m.common_error_generic());
		await load();
	}
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.loans_title()} subtitle={m.loans_subtitle()} />

	{#if loading}
		<ul class="flex flex-col gap-3">
			{#each { length: 3 }, row (row)}
				<li><Card><Skeleton class="h-10 w-full" /></Card></li>
			{/each}
		</ul>
	{:else if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if loans.length === 0}
		<Card><p class="text-sm text-muted-foreground">{m.loans_empty()}</p></Card>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each loans as loan (loan.id)}
				<li>
					<Card>
						<div class="flex items-start gap-3">
							<!-- The arrow is the whole distinction between the two halves of
								 this page, so it leads the row rather than sitting in a column
								 that scrolls away on a phone. -->
							{#if loan.direction === 'out'}
								<ArrowUpRight class="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
							{:else}
								<ArrowDownLeft class="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
							{/if}

							<div class="min-w-0 flex-1">
								<p class="truncate font-medium">
									{loan.quantity}&times; {loan.card?.name}
									{#if loan.card?.subtitle}
										<span class="text-muted-foreground">— {loan.card.subtitle}</span>
									{/if}
								</p>
								<p class="text-xs text-muted-foreground">
									{LOCALE_LABELS[loan.locale] ?? loan.locale} · {CARD_FINISH_LABELS[loan.finish]}
								</p>
								<p class="text-sm">
									{loan.direction === 'out'
										? m.loans_out({ name: loan.borrower.name })
										: m.loans_in({ name: loan.lender.name })}
									<span class="text-xs text-muted-foreground">
										{m.loans_since({ date: formatDate(loan.lentAt) })}
									</span>
								</p>
								{#if loan.note}
									<p class="mt-1 text-xs text-muted-foreground">{loan.note}</p>
								{/if}
							</div>

							<div class="flex shrink-0 flex-col items-end gap-2">
								{#if loan.open}
									<Badge variant="warning">{m.loans_open()}</Badge>
									<!-- Only the lender: the record says where the owner's cards
										 are, so only the owner can say they are back. -->
									{#if loan.direction === 'out'}
										<Button variant="outline" size="sm" onclick={() => markReturned(loan)}>
											{m.loans_mark_returned()}
										</Button>
									{/if}
								{:else}
									<span class="text-xs text-muted-foreground">
										{m.loans_returned({ date: formatDate(loan.returnedAt) })}
									</span>
								{/if}
							</div>
						</div>
					</Card>
				</li>
			{/each}
		</ul>
	{/if}
</div>
