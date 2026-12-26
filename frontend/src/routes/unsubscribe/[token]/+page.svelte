<script lang="ts">
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	/**
	 * The way out written in every Monday mail. It asks for one press, because the
	 * programs that scan mail open every link in it: a page that unsubscribed on being
	 * opened would unsubscribe people who never read the message.
	 */
	let step = $state<'asking' | 'stopping' | 'stopped' | 'failed'>('asking');

	async function stop() {
		step = 'stopping';
		const [, error] = await api
			.request('weekly_mail.following.unsubscribe', { body: { token: page.params.token ?? '' } })
			.safe();
		step = error ? 'failed' : 'stopped';
	}
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<PageTitle title={m.unsubscribe_title()} class="justify-center" />
	<Card>
		<div class="flex flex-col items-center gap-4 text-center" aria-live="polite">
			{#if step === 'stopped'}
				<p>{m.unsubscribe_done()}</p>
				<Button variant="outline" href={resolve('/')}>{m.error_home()}</Button>
			{:else}
				<p class="text-muted-foreground">{m.unsubscribe_text()}</p>
				<Button disabled={step === 'stopping'} onclick={stop}>{m.unsubscribe_action()}</Button>
				{#if step === 'failed'}
					<p class="text-sm text-destructive" role="alert">{m.unsubscribe_failed()}</p>
				{/if}
			{/if}
		</div>
	</Card>
</div>
