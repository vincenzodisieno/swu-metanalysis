<script lang="ts">
	import { goto } from '$app/navigation';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { authState } from '$lib/auth.svelte';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';
	import DeckAnalysisView from '$lib/components/decks/DeckAnalysisView.svelte';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Analysis = Registry['decks.decks.analyze']['types']['response']['data'];

	let { data }: PageProps = $props();

	let source = $state('');
	let analysis = $state<Analysis | null>(null);
	let analyzing = $state(false);
	let failure = $state<string | null>(null);
	let name = $state('');
	let saving = $state(false);

	const suggestedName = $derived(
		analysis?.archetype
			? `${analysis.archetype.leader} · ${analysis.archetype.base}`
			: (analysis?.leader?.name ?? '')
	);

	async function analyze() {
		analyzing = true;
		failure = null;
		const [result, error] = await api
			.request('decks.decks.analyze', { body: { source, q: data.q } })
			.safe();
		analyzing = false;
		if (error) {
			analysis = null;
			failure = errorOf(error) ? m.import_unreadable() : m.common_error_generic();
			return;
		}
		analysis = result.data;
		if (!name) name = suggestedName;
	}

	async function save() {
		saving = true;
		const [result, error] = await api
			.request('saved_decks.decks.store', { body: { name: name || suggestedName, source } })
			.safe();
		saving = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(m.import_saved());
		await goto(resolve('/(site)/(admin)/lists/[id]', { id: String(result.data.id) }));
	}
</script>

<div class="flex flex-col gap-5">
	<PageTitle title={m.import_title()} subtitle={m.import_subtitle()} />

	<Card>
		<div class="flex flex-col gap-3">
			<label class="flex flex-col gap-1.5">
				<span class="text-sm font-medium">{m.import_paste_label()}</span>
				<textarea
					bind:value={source}
					rows="10"
					class="w-full rounded-md border border-border bg-background p-3 font-mono text-xs leading-relaxed"
					placeholder={m.import_placeholder()}></textarea>
				<span class="text-xs text-muted-foreground">{m.import_formats()}</span>
			</label>
			<div class="flex flex-wrap items-center gap-3">
				<Button disabled={analyzing || !source.trim()} onclick={analyze}>
					{analyzing ? m.common_loading() : m.import_analyze()}
				</Button>
				{#if failure}
					<span class="text-sm text-destructive">{failure}</span>
				{/if}
			</div>
		</div>
	</Card>

	{#if analysis}
		<!-- Saving is the one thing here that needs an account: reading a list
			 against the meta is for anybody. -->
		<Card>
			{#if authState.isAuthenticated}
				<div class="flex flex-col gap-2 sm:flex-row sm:items-end">
					<div class="w-full sm:max-w-sm">
						<Input label={m.import_name_label()} bind:value={name} maxlength={120} />
					</div>
					<Button disabled={saving || !(name || suggestedName)} onclick={save}>
						{m.import_save()}
					</Button>
				</div>
			{:else}
				<SignInPrompt message={m.import_sign_in()} />
			{/if}
		</Card>

		<DeckAnalysisView {analysis} name={name || suggestedName || m.import_title()} />
	{/if}
</div>
