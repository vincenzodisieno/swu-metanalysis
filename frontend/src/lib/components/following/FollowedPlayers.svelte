<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { deckLabel, formatDate } from '$lib/utils';
	import PlayerAvatar from '$lib/components/common/PlayerAvatar.svelte';
	import type { Registry } from '$api-registry/schema';

	type Player =
		Registry['following.following.index']['types']['response']['data']['players'][number];

	/** People: their record in the scope, and how their last event went, with what. */
	interface Props {
		players: Player[];
		/** The reader, marked wherever they are in the list. */
		me?: number | null;
		onremove?: (player: Player) => void;
	}

	let { players, me = null, onremove }: Props = $props();

	const recordOf = (run: { wins: number; losses: number; draws: number }) =>
		`${run.wins}-${run.losses}${run.draws > 0 ? `-${run.draws}` : ''}`;

	function lastEventOf({ lastEvent }: Player): string {
		if (!lastEvent) return m.following_player_absent();
		const { placement, players: field, leader, base, date } = lastEvent;
		const finish =
			placement === null
				? m.following_playing()
				: m.following_finish({ place: placement, players: field });
		const deck = leader === 'Unknown' ? m.tournament_deck_unknown() : deckLabel(leader, base);
		return `${formatDate(date)} · ${finish} · ${deck}`;
	}
</script>

<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
	{#each players as player (player.id)}
		<li class="flex items-center hover:bg-accent/40">
			<a
				href={resolve('/(site)/(public)/players/[id]', { id: String(player.id) })}
				class="flex min-w-0 flex-1 items-center gap-3 px-3 py-2"
			>
				<PlayerAvatar name={player.name} src={player.profileImageUrl} class="size-9" />
				<span class="flex min-w-0 flex-1 flex-col leading-tight">
					<span class="flex items-center gap-2">
						<span class="truncate font-medium">{player.name}</span>
						{#if player.id === me}
							<span
								class="shrink-0 rounded-full bg-primary/10 px-2 text-xs font-medium text-primary"
							>
								{m.following_you()}
							</span>
						{/if}
					</span>
					<span class="truncate text-xs text-muted-foreground tabular-nums">
						{lastEventOf(player)}
					</span>
				</span>
				{#if player.events > 0}
					<span class="flex shrink-0 flex-col items-end leading-tight tabular-nums">
						<span class="font-semibold">{recordOf(player)}</span>
						<span class="text-xs text-muted-foreground">
							{player.events === 1
								? m.following_one_event()
								: m.following_events({ count: player.events })}
						</span>
					</span>
				{/if}
			</a>
			{#if onremove}
				<button
					type="button"
					class="mr-2 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
					aria-label={m.following_stop({ name: player.name })}
					title={m.following_unfollow()}
					onclick={() => onremove(player)}
				>
					<X class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</li>
	{/each}
</ul>
