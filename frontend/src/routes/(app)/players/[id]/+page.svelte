<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.show']['types']['response']['data'];

	const id = Number(page.params.id);

	let player = $state<Player | null>(null);
	let loadError = $state(false);

	$effect(() => {
		api
			.request('players.players.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = true;
					return;
				}
				player = result.data;
			});
	});
</script>

<div class="mx-auto flex max-w-3xl flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.players_detail_title()}</h1>

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if player}
		<Card>
			<div class="flex items-baseline justify-between gap-4">
				<span class="text-lg font-semibold">{player.name}</span>
				<span class="text-sm text-muted-foreground">
					{player.tournaments.length}
					{m.players_column_tournaments()}
				</span>
			</div>
		</Card>

		<Card>
			{#if player.tournaments.length > 0}
				<div class="overflow-x-auto">
					<table class="w-full text-left text-sm">
						<thead class="border-b border-border text-muted-foreground">
							<tr>
								<th class="py-2 pr-4 font-medium">{m.tournaments_column_date()}</th>
								<th class="py-2 pr-4 font-medium">{m.tournaments_column_type()}</th>
								<th class="py-2 pr-4 font-medium">{m.tournaments_column_format()}</th>
								<th class="py-2 pr-4 font-medium">{m.players_placement()}</th>
								<th class="py-2 pr-4 font-medium">{m.players_record()}</th>
								<th class="py-2 font-medium"></th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border">
							{#each player.tournaments as t (t.id)}
								<tr>
									<td class="py-2 pr-4">{typeof t.date === 'string' ? t.date.slice(0, 10) : '—'}</td
									>
									<td class="py-2 pr-4">{t.type}</td>
									<td class="py-2 pr-4"><FormatBadge format={t.format} /></td>
									<td class="py-2 pr-4">{t.placement ?? '—'}</td>
									<!-- Three numbers that mean three different things; colouring them
										 saves reading the header to remember which is which. -->
									<td class="py-2 pr-4 tabular-nums">
										<span class="text-success">{t.wins}</span><span class="text-muted-foreground"
											>-</span
										><span class="text-destructive">{t.losses}</span><span
											class="text-muted-foreground">-{t.draws}</span
										>
									</td>
									<td class="py-2 text-right">
										<a
											class="inline-flex items-center gap-1 text-primary hover:underline"
											href={resolve('/(app)/tournaments/[id]', { id: String(t.id) })}
										>
											{m.common_view()}
											<ChevronRight class="size-3.5 shrink-0" aria-hidden="true" />
										</a>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{/if}
		</Card>
	{:else}
		<Card><p class="text-sm text-muted-foreground">{m.common_loading()}</p></Card>
	{/if}
</div>
