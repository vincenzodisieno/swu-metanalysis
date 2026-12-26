<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { KINDS } from '$lib/feedback';
	import Button from '$lib/components/common/Button.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import { FEEDBACK_KINDS, FEEDBACK_MESSAGE_MAX, type FeedbackKind } from '$shared/feedback';

	/** `about` is the page the reader came from, sent along unless they take it off. */
	let { about = $bindable('') }: { about?: string } = $props();

	let kind = $state<FeedbackKind>('bug');
	let message = $state('');
	let contact = $state('');
	/** Left empty by every person, because it is not on the screen. */
	let website = $state('');
	let sending = $state(false);
	let sent = $state(false);
	let failure = $state('');

	const segments = FEEDBACK_KINDS.map((id) => ({
		id,
		label: KINDS[id].label(),
		icon: KINDS[id].icon
	}));
	const placeholder = $derived(
		kind === 'bug' ? m.feedback_placeholder_bug() : m.feedback_placeholder_idea()
	);

	async function send(event: SubmitEvent) {
		event.preventDefault();
		sending = true;
		failure = '';
		const body = {
			kind,
			message,
			contact: contact.trim() || null,
			path: about || null,
			website
		};
		const [, error] = await api.request('feedback.feedback.store', { body }).safe();
		sending = false;
		if (error) {
			failure = error.isStatus(429) ? m.feedback_too_many() : m.feedback_not_sent();
			return;
		}
		message = '';
		sent = true;
	}
</script>

{#if sent}
	<div
		class="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-4"
		role="status"
	>
		<p class="flex items-center gap-2 font-display text-lg font-semibold">
			<Check class="size-5 shrink-0 text-success" aria-hidden="true" />
			{m.feedback_sent_title()}
		</p>
		<p class="text-muted-foreground">
			{contact.trim() ? m.feedback_sent_answer() : m.feedback_sent_text()}
		</p>
		<Button variant="outline" onclick={() => (sent = false)}>{m.feedback_another()}</Button>
	</div>
{:else}
	<form
		class="relative flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
		onsubmit={send}
	>
		<Segmented
			label={m.feedback_kind()}
			{segments}
			value={kind}
			onchange={(id) => (kind = id as FeedbackKind)}
			class="self-start"
		/>

		<label class="flex flex-col gap-1.5">
			<span class="text-sm font-medium">{m.feedback_message()}</span>
			<textarea
				bind:value={message}
				rows="6"
				required
				minlength="5"
				maxlength={FEEDBACK_MESSAGE_MAX}
				{placeholder}
				class="w-full rounded-md border border-input bg-background p-3 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus:border-ring sm:text-sm"
			></textarea>
		</label>

		{#if about}
			<p class="flex items-center gap-1.5 text-sm text-muted-foreground">
				<span class="min-w-0 truncate">
					{m.feedback_about()} <span class="text-foreground">{about}</span>
				</span>
				<button
					type="button"
					class="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-accent hover:text-foreground"
					aria-label={m.feedback_about_remove()}
					title={m.feedback_about_remove()}
					onclick={() => (about = '')}
				>
					<X class="size-4" aria-hidden="true" />
				</button>
			</p>
		{/if}

		<Input
			type="email"
			autocomplete="email"
			maxlength={254}
			label={m.feedback_contact()}
			hint={m.feedback_contact_hint()}
			bind:value={contact}
		/>

		<!-- Out of sight and out of the tab order: only a program filling in everything it
			 finds writes here, and what it sends is dropped. -->
		<label class="absolute -left-[200vw]" aria-hidden="true">
			Website
			<input type="text" name="website" tabindex="-1" autocomplete="off" bind:value={website} />
		</label>

		<div class="flex flex-wrap items-center gap-3">
			<Button type="submit" disabled={sending || message.trim().length < 5}>
				{sending ? m.feedback_sending() : m.feedback_send()}
			</Button>
			{#if failure}<p class="text-sm text-destructive" role="alert">{failure}</p>{/if}
		</div>
	</form>
{/if}
