<script lang="ts">
	import { resolve } from '$app/paths';
	import { authState } from '$lib/auth.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
	import LocaleToggle from '$lib/components/common/LocaleToggle.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { m } from '$lib/paraglide/messages';
</script>

<header
	class="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60"
>
	<div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
		<a href={resolve('/')} class="font-semibold tracking-tight">{m.app_name()}</a>
		<div class="flex items-center gap-2">
			{#if !authState.initializing}
				{#if authState.isAuthenticated}
					<Button variant="ghost" size="sm" href={resolve('/dashboard')}>{m.nav_dashboard()}</Button
					>
					{#if permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)}
						<Button variant="ghost" size="sm" href={resolve('/roles')}>{m.nav_roles()}</Button>
					{/if}
					{#if permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)}
						<Button variant="ghost" size="sm" href={resolve('/permissions')}
							>{m.nav_permissions()}</Button
						>
					{/if}
					{#if permissionsState.has(PERMISSION_SLUGS.USERS_VIEW)}
						<Button variant="ghost" size="sm" href={resolve('/users')}>{m.nav_users()}</Button>
					{/if}
					{#if permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW)}
						<Button variant="ghost" size="sm" href={resolve('/jobs')}>{m.nav_jobs()}</Button>
					{/if}
					<Button variant="outline" size="sm" onclick={() => authState.logout()}>
						{m.nav_log_out()}
					</Button>
				{:else}
					<Button variant="outline" size="sm" href={resolve('/login')}>{m.nav_log_in()}</Button>
				{/if}
			{/if}
			<LocaleToggle />
			<ThemeToggle />
		</div>
	</div>
</header>
