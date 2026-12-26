<script lang="ts">
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import { authState } from '$lib/auth.svelte';
	import { KINDS, STATES } from '$lib/feedback';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { toastState } from '$lib/toast.svelte';
	import { formatCount } from '$lib/utils';
	import AccountPopover from '$lib/components/auth/AccountPopover.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import type { Registry } from '$api-registry/schema';

	type Item = Registry['feedback.feedback.index']['types']['response']['data'][number];

	/** What was asked for and what became of it. Null when it could not be read. */
	let { items = $bindable() }: { items: Item[] | null } = $props();

	const answered = (item: Item) => item.state === 'done' || item.state === 'declined';

	async function vote(item: Item) {
		const [result, error] = await api
			.request('feedback.feedback.vote', {
				params: { id: item.id },
				body: { wanted: !item.wanted }
			})
			.safe();
		if (!error) items = result.data;
		else if (!authState.user?.isGuest) toastState.error(m.common_error_generic());
	}
</script>

<section class="flex min-w-0 flex-col gap-1.5">
	<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">
		{m.feedback_board_title()}
	</h2>

	{#if !items || items.length === 0}
		<div class="rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground">
			{#if items}{m.feedback_board_empty()}{:else}<StateMessage state="error" />{/if}
		</div>
	{:else}
		<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
			{#each items as item (item.id)}
				{@const Icon = KINDS[item.kind].icon}
				<li class="flex items-center gap-3 px-3 py-2.5">
					<AccountPopover message={m.feedback_vote_account()} onpress={() => vote(item)}>
						{#snippet button({ press })}
							<button
								type="button"
								class="flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center rounded-md border text-sm font-semibold tabular-nums transition-colors disabled:opacity-60 {item.wanted
									? 'border-primary bg-primary/10 text-primary'
									: 'border-border text-muted-foreground hover:bg-accent hover:text-foreground'}"
								disabled={answered(item)}
								aria-pressed={item.wanted}
								aria-label={m.feedback_vote_label({ title: item.title, count: item.votes })}
								title={m.feedback_vote()}
								onclick={press}
							>
								<ChevronUp class="size-4" aria-hidden="true" />
								{formatCount(item.votes)}
							</button>
						{/snippet}
					</AccountPopover>
					<span class="min-w-0 flex-1">
						<span class="block font-medium break-words">{item.title}</span>
						<span class="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
							<Icon class="size-3.5 shrink-0" aria-hidden="true" />
							{KINDS[item.kind].label()}
						</span>
					</span>
					<Badge variant={STATES[item.state].badge}>{STATES[item.state].label()}</Badge>
				</li>
			{/each}
		</ul>
	{/if}
</section>
