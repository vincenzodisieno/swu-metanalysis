<script lang="ts">
	import Mail from '@lucide/svelte/icons/mail';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { KINDS, STATES } from '$lib/feedback';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { toastState } from '$lib/toast.svelte';
	import { formatDateTime } from '$lib/utils';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import { FEEDBACK_STATES, FEEDBACK_TITLE_MAX, type FeedbackState } from '$shared/feedback';
	import type { Registry } from '$api-registry/schema';

	type Received = Registry['feedback.feedback.received']['types']['response']['data'][number];
	type Published = Registry['feedback.feedback.index']['types']['response']['data'];
	type Draft = { state: FeedbackState; title: string };

	/**
	 * Everything that came in, for whoever answers it: a state, and the title that puts an
	 * item on the public list. `onchange` hands the page that list as it now reads.
	 */
	let { onchange }: { onchange: (published: Published) => void } = $props();

	let items = $state.raw<Received[] | null>(null);
	let failed = $state(false);
	let drafts = $state<Record<number, Draft>>({});
	let deleting = $state<Received | null>(null);

	const states = FEEDBACK_STATES.map((id) => ({ value: id, label: STATES[id].label() }));

	$effect(() => {
		api
			.request('feedback.feedback.received', {})
			.safe()
			.then(([result, error]) => {
				failed = Boolean(error);
				if (!error) show(result.data);
			});
	});

	function show(received: Received[]) {
		drafts = Object.fromEntries(
			received.map((item) => [item.id, { state: item.state, title: item.title ?? '' }])
		);
		items = received;
	}

	const changed = (item: Received) =>
		drafts[item.id].state !== item.state || drafts[item.id].title.trim() !== (item.title ?? '');

	async function save(item: Received) {
		const { state, title } = drafts[item.id];
		const [result, error] = await api
			.request('feedback.feedback.answer', {
				params: { id: item.id },
				body: { state, title: title.trim() || null }
			})
			.safe();
		if (error) toastState.error(m.common_error_generic());
		else await refresh(result.data);
	}

	async function remove(item: Received) {
		const [result, error] = await api
			.request('feedback.feedback.destroy', { params: { id: item.id } })
			.safe();
		if (error) toastState.error(m.common_error_generic());
		else await refresh(result.data);
	}

	async function refresh(received: Received[]) {
		show(received);
		const [result, error] = await api.request('feedback.feedback.index', {}).safe();
		if (!error) onchange(result.data);
	}
</script>

<section class="flex flex-col gap-1.5">
	<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">
		{m.feedback_inbox_title()}
	</h2>
	<p class="max-w-[75ch] text-sm text-muted-foreground">{m.feedback_inbox_note()}</p>

	{#if failed}
		<div class="rounded-lg border border-border bg-card px-4 py-6">
			<StateMessage state="error" />
		</div>
	{:else if !items}
		<Skeleton class="h-32 w-full rounded-lg" />
	{:else if items.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground">
			{m.feedback_inbox_empty()}
		</p>
	{:else}
		<ul class="divide-y divide-border/60 rounded-lg border border-border bg-card">
			{#each items as item (item.id)}
				{@const Icon = KINDS[item.kind].icon}
				<li class="flex flex-col gap-3 p-4">
					<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
						<span class="inline-flex items-center gap-1.5 font-medium text-foreground">
							<Icon class="size-4 shrink-0" aria-hidden="true" />
							{KINDS[item.kind].label()}
						</span>
						<Badge variant={STATES[item.state].badge}>{STATES[item.state].label()}</Badge>
						<span class="tabular-nums">{formatDateTime(item.createdAt)}</span>
						{#if item.path}<span class="break-all">{item.path}</span>{/if}
					</div>
					<p class="max-w-[75ch] break-words whitespace-pre-wrap">{item.message}</p>
					{#if item.agent}
						<p class="text-xs break-words text-muted-foreground">{item.agent}</p>
					{/if}
					<div class="flex flex-wrap items-end gap-2">
						<div class="min-w-0 basis-full sm:max-w-md sm:flex-1 sm:basis-64">
							<Input
								aria-label={m.feedback_public_title()}
								placeholder={m.feedback_public_title()}
								maxlength={FEEDBACK_TITLE_MAX}
								bind:value={drafts[item.id].title}
							/>
						</div>
						<Select
							label={m.feedback_state()}
							options={states}
							value={drafts[item.id].state}
							onchange={(id) => (drafts[item.id].state = id as FeedbackState)}
						/>
						<Button disabled={!changed(item)} onclick={() => save(item)}>{m.common_save()}</Button>
						{#if item.contact}
							<Button variant="outline" href="mailto:{item.contact}">
								<Mail class="size-4" aria-hidden="true" />
								{m.feedback_reply()}
							</Button>
						{/if}
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.common_delete()}
							title={m.common_delete()}
							onclick={() => (deleting = item)}
						>
							<Trash2 class="size-4" aria-hidden="true" />
						</Button>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<ConfirmDialog
	open={deleting !== null}
	title={m.feedback_delete_title()}
	message={m.feedback_delete_text()}
	confirmLabel={m.common_delete()}
	destructive
	onConfirm={() => {
		if (deleting) remove(deleting);
		deleting = null;
	}}
	onCancel={() => (deleting = null)}
/>
