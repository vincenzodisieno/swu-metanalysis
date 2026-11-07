<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import { facetsState } from '$lib/facets.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import type { Registry } from '$api-registry/schema';

	type Level = Registry['event_levels.event_levels.index']['types']['response']['data'][number];

	let rows = $state<(Level & { draft: string })[] | null>(null);
	let saving = $state(false);
	let failed = $state(false);

	const toRows = (levels: Level[]) =>
		levels.map((level) => ({ ...level, draft: level.rank === null ? '' : String(level.rank) }));

	$effect(() => {
		void api
			.request('event_levels.event_levels.index', {})
			.safe()
			.then(([result, error]) => {
				failed = Boolean(error);
				rows = error ? [] : toRows(result.data);
			});
	});

	/** Read off the drafts, so the order on screen is the order that will be saved. */
	const ordered = $derived(
		[...(rows ?? [])].sort((a, b) => {
			const left = a.draft === '' ? Infinity : Number(a.draft);
			const right = b.draft === '' ? Infinity : Number(b.draft);
			return left - right || a.type.localeCompare(b.type);
		})
	);

	const changed = $derived(
		(rows ?? []).filter((row) => row.draft !== (row.rank === null ? '' : String(row.rank)))
	);

	const valid = (draft: string) =>
		draft === '' || (/^\d{1,4}$/.test(draft) && Number(draft) <= 1000);

	async function save() {
		if (!rows || changed.some((row) => !valid(row.draft))) return;
		saving = true;
		const [result, error] = await api
			.request('event_levels.event_levels.update', {
				body: {
					levels: changed.map((row) => ({
						type: row.type,
						rank: row.draft === '' ? null : Number(row.draft)
					}))
				}
			})
			.safe();
		saving = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		rows = toRows(result.data);
		// The filter bar reads the ladder from the facets; ask again so it follows.
		void facetsState.load(true);
		toastState.success(m.event_levels_saved());
	}
</script>

<svelte:head><title>{m.event_levels_title()} · {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle title={m.event_levels_title()} subtitle={m.event_levels_subtitle()} />

	{#if failed}
		<Card><p class="text-sm text-muted-foreground">{m.event_levels_denied()}</p></Card>
	{:else if rows === null}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else}
		<Card padding={false}>
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="border-b border-border text-muted-foreground">
						<tr>
							<th class="px-4 py-2 font-medium">{m.event_levels_type()}</th>
							<th class="px-4 py-2 text-right font-medium">{m.event_levels_tournaments()}</th>
							<th class="px-4 py-2 font-medium">{m.event_levels_rank()}</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each ordered as row (row.type)}
							<tr class={row.draft === '' ? 'text-muted-foreground' : ''}>
								<td class="px-4 py-2">{row.type}</td>
								<td class="px-4 py-2 text-right tabular-nums">{row.tournaments}</td>
								<td class="px-4 py-2">
									<input
										type="text"
										inputmode="numeric"
										bind:value={row.draft}
										placeholder={m.event_levels_unranked()}
										aria-label={m.event_levels_rank_for({ type: row.type })}
										class="h-8 w-24 rounded-md border bg-background px-2 text-sm tabular-nums {valid(
											row.draft
										)
											? 'border-input'
											: 'border-destructive'}"
									/>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
		<p class="text-xs text-muted-foreground">{m.event_levels_hint()}</p>
		<div>
			<Button
				disabled={saving || changed.length === 0 || changed.some((row) => !valid(row.draft))}
				onclick={save}
			>
				{m.event_levels_save()}
			</Button>
		</div>
	{/if}
</div>
