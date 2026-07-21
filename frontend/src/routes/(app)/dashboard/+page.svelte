<script lang="ts">
	import { authState } from '$lib/auth.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

{#if authState.user}
	<div class="flex flex-col gap-6">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{m.dashboard_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.dashboard_subtitle()}</p>
		</div>

		<Card>
			{#snippet header()}
				<h2 class="text-lg font-semibold">{m.dashboard_your_account()}</h2>
			{/snippet}
			<dl class="flex flex-col gap-2 text-sm">
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.dashboard_name()}</dt>
					<dd>{authState.user.fullName ?? '—'}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.dashboard_email()}</dt>
					<dd>{authState.user.email}</dd>
				</div>
				<div class="flex justify-between gap-4">
					<dt class="text-muted-foreground">{m.dashboard_initials()}</dt>
					<dd><Badge>{authState.user.initials}</Badge></dd>
				</div>
			</dl>
			{#snippet footer()}
				<Button variant="outline" size="sm" onclick={() => authState.logout()}>
					{m.nav_log_out()}
				</Button>
			{/snippet}
		</Card>
	</div>
{/if}
