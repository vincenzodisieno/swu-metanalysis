<script lang="ts">
	import Bot from '@lucide/svelte/icons/bot';
	import { env } from '$env/dynamic/public';
	import { m } from '$lib/paraglide/messages';

	/**
	 * The way to the community server, from the foot of every page.
	 *
	 * The server publishes the weekly report on its own every Monday, and until
	 * now the site gave nobody any way of knowing it existed - the one place the
	 * two halves of this project could point at each other, and neither did.
	 *
	 * Off unless configured, like the analytics: an invite can be revoked and
	 * reissued, so it is deployment configuration rather than a constant, and a
	 * fork or a dev machine draws nothing.
	 *
	 * The icon is Discord's own mark, and it is the only borrowed one in the
	 * interface. Every other glyph here is ours because a glyph should inherit
	 * `currentColor` and mean what we say it means; this one has to be
	 * recognisable at a glance instead, which is the whole job it is doing.
	 */
	const href = $derived(env.PUBLIC_DISCORD_URL);

	/** The bot that answers /meta, /deck and /matchup, offered once there is one. */
	const bot = $derived(
		env.PUBLIC_DISCORD_APPLICATION_ID &&
			`https://discord.com/oauth2/authorize?client_id=${env.PUBLIC_DISCORD_APPLICATION_ID}`
	);
</script>

{#if href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- an address on somebody else's site; there is no route here to resolve -->
	<a
		class="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground hover:underline"
		{href}
		target="_blank"
		rel="noopener noreferrer"
	>
		<svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
			<path
				d="M20.317 4.369A19.8 19.8 0 0 0 15.432 3a13.9 13.9 0 0 0-.617 1.243 18.3 18.3 0 0 0-5.63 0A13 13 0 0 0 8.56 3a19.7 19.7 0 0 0-4.888 1.372C.568 8.98-.27 13.474.14 17.9a19.9 19.9 0 0 0 5.993 3.03 14.6 14.6 0 0 0 1.284-2.077 13 13 0 0 1-2.022-.968q.255-.184.494-.376a14.2 14.2 0 0 0 12.222 0q.243.196.494.376a13 13 0 0 1-2.026.97 14.4 14.4 0 0 0 1.284 2.075 19.9 19.9 0 0 0 5.996-3.03c.48-5.132-.821-9.585-3.542-13.532M8.02 15.178c-1.183 0-2.157-1.085-2.157-2.419s.955-2.42 2.157-2.42 2.176 1.086 2.156 2.42c0 1.334-.954 2.42-2.156 2.42m7.960 0c-1.183 0-2.157-1.085-2.157-2.419s.955-2.42 2.157-2.42 2.176 1.086 2.156 2.42c0 1.334-.954 2.42-2.156 2.42"
			/>
		</svg>
		{m.nav_discord()}
	</a>
	{#if bot}
		<a
			class="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground hover:underline"
			href={bot}
			target="_blank"
			rel="noopener noreferrer"
		>
			<Bot class="size-4 shrink-0" aria-hidden="true" />
			{m.nav_discord_bot()}
		</a>
	{/if}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/if}
