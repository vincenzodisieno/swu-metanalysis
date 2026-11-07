<script lang="ts">
	import Target from '@lucide/svelte/icons/target';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import { COUNTINGS, goalTitle } from '$lib/wishlist';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import { WISH_GOAL_MAX_COPIES, type WishCounting } from '$shared/wishlist';

	type CatalogSet = { code: string; name: string | null };

	/** `initialSet` is the catalog tab the reader came from, if any. */
	let { initialSet = null, oncreated }: { initialSet?: string | null; oncreated: () => void } =
		$props();

	let sets = $state<CatalogSet[]>([]);
	let picked = $state<CatalogSet[]>([]);
	let copies = $state(3);
	let counting = $state<WishCounting>('card');
	let busy = $state(false);

	$effect(() => {
		void api
			.request('cards.cards.sets', {})
			.safe()
			.then(([result, error]) => {
				if (error) return;
				sets = result.data.map((set) => ({ code: set.code, name: set.name }));
				const start = initialSet ? sets.find((set) => set.code === initialSet) : undefined;
				if (start) picked = [start];
			});
	});

	const setLabel = (set: CatalogSet) => (set.name ? `${set.name} (${set.code})` : set.code);

	async function searchSets(words: string): Promise<CatalogSet[]> {
		const needle = words.trim().toLowerCase();
		return sets.filter((set) => setLabel(set).toLowerCase().includes(needle));
	}

	/** The three goals the wishlist exists for, one tap each; the rest is below. */
	const PRESETS: { label: () => string; copies: number; counting: WishCounting }[] = [
		{ label: m.wishlist_preset_collection, copies: 1, counting: 'card' },
		{ label: m.wishlist_preset_play, copies: 3, counting: 'card' },
		{ label: m.wishlist_preset_set, copies: 3, counting: 'set' }
	];

	const set = $derived(picked[0] ?? null);
	// Read back before it is saved, in the words the list will use for it.
	const preview = $derived(
		goalTitle({ set: set?.code ?? null, setName: set?.name ?? null, copies, counting })
	);

	async function submit() {
		busy = true;
		const [result, error] = await api
			.request('wishlist.wishlist.store_goal', {
				body: { set: set?.code ?? null, copies, counting }
			})
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(m.wishlist_goal_added({ missing: result.data.missing }));
		oncreated();
	}
</script>

<Card id="goal-form">
	{#snippet header()}
		<h2 class="flex items-center gap-2 text-base font-semibold">
			<Target class="size-5 text-primary" aria-hidden="true" />
			{m.wishlist_goal_new()}
		</h2>
	{/snippet}

	<div class="flex flex-col gap-4">
		<div class="flex flex-col gap-1.5">
			<span class="text-xs text-muted-foreground">{m.wishlist_goal_presets()}</span>
			<div class="flex flex-wrap gap-2">
				{#each PRESETS as preset (preset.label())}
					{@const active = preset.copies === copies && preset.counting === counting}
					<button
						type="button"
						class="rounded-md border px-2.5 py-1.5 text-sm {active
							? 'border-primary bg-primary/10 text-foreground'
							: 'border-border text-muted-foreground hover:text-foreground'}"
						aria-pressed={active}
						onclick={() => {
							copies = preset.copies;
							counting = preset.counting;
						}}
					>
						{preset.label()}
					</button>
				{/each}
			</div>
		</div>

		<div class="w-full max-w-sm">
			<Autocomplete
				label={m.wishlist_goal_set()}
				placeholder={m.wishlist_goal_all_sets()}
				hint={m.wishlist_goal_set_hint()}
				single
				bind:selected={picked}
				fetcher={searchSets}
				getId={(entry: CatalogSet) => entry.code}
				getLabel={setLabel}
			/>
		</div>

		<fieldset class="flex flex-col gap-1.5">
			<legend class="mb-1.5 text-sm font-medium">{m.wishlist_goal_copies()}</legend>
			<div class="flex gap-2">
				{#each Array.from({ length: WISH_GOAL_MAX_COPIES }, (_, index) => index + 1) as count (count)}
					<button
						type="button"
						class="flex size-10 items-center justify-center rounded-md border text-sm font-semibold tabular-nums {copies ===
						count
							? 'border-primary bg-primary/10'
							: 'border-border text-muted-foreground hover:text-foreground'}"
						aria-pressed={copies === count}
						onclick={() => (copies = count)}
					>
						{count}
					</button>
				{/each}
			</div>
			<span class="text-xs text-muted-foreground">{m.wishlist_goal_leaders()}</span>
		</fieldset>

		<fieldset class="flex flex-col gap-1.5">
			<legend class="mb-1.5 text-sm font-medium">{m.wishlist_goal_counting()}</legend>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each COUNTINGS as option (option.counting)}
					<label
						class="flex cursor-pointer gap-2.5 rounded-md border p-2.5 {counting === option.counting
							? 'border-primary bg-primary/5'
							: 'border-border hover:border-primary/50'}"
					>
						<input
							type="radio"
							name="goal-counting"
							class="mt-0.5 accent-primary"
							value={option.counting}
							bind:group={counting}
						/>
						<span class="flex flex-col gap-0.5">
							<span class="text-sm font-medium">{option.title()}</span>
							<span class="text-xs text-muted-foreground">{option.hint()}</span>
						</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="flex flex-wrap items-center gap-3">
			<Button disabled={busy} onclick={submit}>{m.wishlist_goal_add()}</Button>
			<span class="text-sm text-muted-foreground">{preview}</span>
		</div>
	</div>
</Card>
