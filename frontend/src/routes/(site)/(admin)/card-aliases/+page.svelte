<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { toastState } from '$lib/toast.svelte';
	import type { Registry } from '$api-registry/schema';

	type Alias = Registry['cardAliases.cards.aliases']['types']['response']['data'][number];

	/**
	 * Every name somebody answered by hand, and what it is still earning.
	 *
	 * An alias is written on the unresolved page and then disappears from view.
	 * That is how fifty of them stayed on after the translations had made them
	 * redundant, and how three that could not be right every time went unnoticed:
	 * nothing ever listed them again.
	 */
	let aliases = $state<Alias[]>([]);
	let loading = $state(true);
	let loadError = $state(false);
	let removing = $state<number | null>(null);

	/** Which verdicts are on show; all of them until somebody narrows it. */
	let only = $state<Alias['verdict'] | null>(null);

	async function load() {
		const [result, error] = await api.request('cardAliases.cards.aliases', {}).safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		aliases = result.data;
	}

	$effect(() => {
		void load();
	});

	const counts = $derived.by(() => {
		const out = { needed: 0, redundant: 0, guess: 0 };
		for (const alias of aliases) out[alias.verdict] += 1;
		return out;
	});

	const shown = $derived(only ? aliases.filter((alias) => alias.verdict === only) : aliases);

	const VERDICTS = [
		{ id: 'needed' as const, label: m.aliases_needed, note: m.aliases_needed_note },
		{ id: 'redundant' as const, label: m.aliases_redundant, note: m.aliases_redundant_note },
		{ id: 'guess' as const, label: m.aliases_guess, note: m.aliases_guess_note }
	];

	const TONE: Record<Alias['verdict'], 'outline' | 'warning' | 'destructive'> = {
		needed: 'outline',
		redundant: 'warning',
		guess: 'destructive'
	};

	async function remove(alias: Alias) {
		removing = alias.id;
		const [, error] = await api
			.request('cardAliases.cards.remove_alias', { params: { id: String(alias.id) } })
			.safe();
		removing = null;

		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}

		aliases = aliases.filter((one) => one.id !== alias.id);
		toastState.success(m.aliases_removed({ name: alias.key }));
	}

	const cardLabel = (alias: Alias) =>
		alias.card
			? `${alias.card.name}${alias.card.subtitle ? ` | ${alias.card.subtitle}` : ''}`
			: m.aliases_no_card();
</script>

<div class="mx-auto flex w-full max-w-4xl flex-col gap-5">
	<PageTitle title={m.aliases_title()} subtitle={m.aliases_subtitle()} />

	{#if loading}
		<Skeleton class="h-64 w-full" />
	{:else if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if aliases.length === 0}
		<Card><p class="text-sm text-muted-foreground">{m.aliases_empty()}</p></Card>
	{:else}
		<!-- The verdict is the point of the page, so it is also how it is filtered:
			 what wants doing is the redundant ones and the guesses. -->
		<div class="flex flex-wrap gap-2">
			{#each VERDICTS as verdict (verdict.id)}
				<button
					type="button"
					class="flex min-h-11 flex-col items-start rounded-lg border px-3 py-1.5 text-left {only ===
					verdict.id
						? 'border-primary bg-primary/10 text-foreground'
						: 'border-border text-muted-foreground hover:bg-accent/50 hover:text-foreground'}"
					aria-pressed={only === verdict.id}
					onclick={() => (only = only === verdict.id ? null : verdict.id)}
				>
					<span class="text-sm font-medium">
						{verdict.label()}
						<span class="tabular-nums">{counts[verdict.id]}</span>
					</span>
					<span class="max-w-72 text-xs">{verdict.note()}</span>
				</button>
			{/each}
		</div>

		<Card>
			<ul class="flex flex-col divide-y divide-border">
				{#each shown as alias (alias.id)}
					<li class="flex flex-wrap items-center gap-3 py-2 text-sm">
						<span class="flex min-w-0 flex-1 flex-col leading-tight">
							<span class="flex min-w-0 flex-wrap items-center gap-2">
								<code class="truncate text-xs">{alias.key}</code>
								<Badge variant={TONE[alias.verdict]}>
									{VERDICTS.find((one) => one.id === alias.verdict)?.label()}
								</Badge>
							</span>
							<span class="truncate text-xs text-muted-foreground">
								{cardLabel(alias)}{alias.card ? ` · ${alias.card.set}` : ''}
								{#if alias.writtenBy}
									· {m.aliases_written_by({ who: alias.writtenBy })}
								{/if}
								{#if alias.writtenAt}
									· {formatDate(alias.writtenAt)}
								{/if}
							</span>
						</span>
						<Button
							variant="ghost"
							size="sm"
							disabled={removing === alias.id}
							onclick={() => remove(alias)}
						>
							<Trash2 class="size-4 shrink-0" aria-hidden="true" />
							{m.common_delete()}
						</Button>
					</li>
				{/each}
			</ul>
		</Card>

		<!-- Said here rather than in a dialog per row: taking an alias away is not
			 destructive, and treating it as if it were would make the page harder to
			 use than the problem it exists to fix. -->
		<p class="text-xs text-muted-foreground">
			{m.aliases_removal_note()}
			<a class="text-primary hover:underline" href={resolve('/unresolved-cards')}>
				{m.nav_unresolved()}
			</a>
		</p>
	{/if}
</div>
