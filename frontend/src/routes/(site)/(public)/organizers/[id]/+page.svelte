<script lang="ts">
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Mail from '@lucide/svelte/icons/mail';
	import Store from '@lucide/svelte/icons/store';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { encodeListQuery } from '$shared/list_query';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Detail = Registry['organizers.organizers.show']['types']['response'];
	type Contact = Registry['organizers_contact.organizers.contact']['types']['response']['data'];
	type DraftResponse = Registry['organizers_contact.organizers.draft']['types']['response'];
	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];

	const id = $derived(page.params.id ?? '');
	const canSeeContact = $derived(permissionsState.has(PERMISSION_SLUGS.ORGANIZERS_CONTACT));
	const canWrite = $derived(permissionsState.has(PERMISSION_SLUGS.ORGANIZERS_WRITE_TO));

	let detail = $state<Detail | null>(null);
	let contact = $state<Contact | null>(null);
	let tournaments = $state<Tournament[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	let draft = $state<DraftResponse | null>(null);
	let sending = $state(false);
	let recording = $state<number | null>(null);

	/**
	 * Il testo come sta per partire.
	 *
	 * Parte dalla bozza e resta modificabile: quello che il server costruisce è
	 * un punto di partenza ragionevole, non una formula, e chi scrive a un
	 * negozio sa cosa vuole dirgli meglio di un modello.
	 */
	let subject = $state('');
	let body = $state('');
	let edited = $state(false);
	/** Bumped after a send, so the draft and the log are read again. */
	let mailNonce = $state(0);

	$effect(() => {
		if (!id) return;
		loading = true;

		api
			.request('organizers.organizers.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				loading = false;
				loadError = !!error;
				detail = error ? null : (result as Detail);
			});
	});

	// Their events, through the tournament list rather than an endpoint of its
	// own: it already knows how to shape a tournament, and this page would only
	// have reimplemented it slightly differently.
	$effect(() => {
		if (!id) return;
		const q = encodeListQuery({
			filters: [{ field: 'organizerId', operator: 'eq', value: id }],
			sort: [{ field: 'date', direction: 'desc' }]
		});

		api
			.request('tournaments.tournaments.index', { query: { perPage: 100, q } })
			.safe()
			.then(([result, error]) => {
				tournaments = error ? [] : result.data;
			});
	});

	// Asked for separately, and only when the reader may have it: the public
	// payload never carries an address at all.
	$effect(() => {
		if (!id || !canSeeContact) return;

		api
			.request('organizers_contact.organizers.contact', { params: { id } })
			.safe()
			.then(([result, error]) => {
				contact = error ? null : result.data;
			});
	});

	$effect(() => {
		if (!id || !canWrite) return;

		// Read into a local, which both declares the dependency as a statement and
		// dates the response: a slow first read landing after a second one would
		// otherwise put the pre-send draft back on screen.
		const attempt = mailNonce;

		api
			.request('organizers_contact.organizers.draft', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (attempt !== mailNonce) return;
				draft = error ? null : (result as DraftResponse);

				// Solo finché nessuno ha toccato niente: ricaricare non deve
				// riscrivere sopra quello che qualcuno stava componendo.
				if (draft && !edited) {
					subject = draft.data.subject;
					body = draft.data.body;
				}
			});
	});

	/**
	 * Why the button is off, in the reader's words.
	 *
	 * The server answers with a token rather than a sentence so the page can say
	 * it in whichever language the reader is using.
	 */
	const blockedLabel = $derived.by(() => {
		switch (draft?.data.blocked) {
			case 'no-events':
				return m.organizers_mail_nothing_pending();
			case 'no-address':
				return m.organizers_no_email();
			case 'no-mailbox':
				return m.organizers_mail_no_mailbox();
			default:
				return null;
		}
	});

	async function send() {
		if (sending || draft?.data.blocked) return;
		sending = true;

		const [, error] = await api
			.request('organizers_contact.organizers.send', { params: { id } })
			.safe();

		sending = false;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}
		toastState.success(m.organizers_mail_sent());
		edited = false;
		mailNonce += 1;
	}

	/**
	 * Segna cosa hanno risposto. Un sì fa ripartire l'import da solo.
	 *
	 * Nessuno può saperlo dal sistema: la risposta arriva nella casella di
	 * qualcuno, non qui. Ed è il momento giusto per rileggere Melee, perché
	 * chiedere a una persona di ricordarsene è chiederle di dimenticarsene.
	 */
	async function record(emailId: number, outcome: 'yes' | 'no') {
		if (recording !== null) return;
		recording = emailId;

		const [result, error] = await api
			.request('organizers_contact.organizers.outcome', {
				params: { id, emailId: String(emailId) },
				body: { outcome }
			})
			.safe();

		recording = null;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}

		toastState.success(
			result.data.reimportJobId ? m.organizers_mail_reimport_started() : m.organizers_mail_noted()
		);
		mailNonce += 1;
	}

	const hostOf = (url: string) => {
		try {
			return new URL(url).hostname.replace(/^www\./, '');
		} catch {
			return url;
		}
	};

	const columns: Column<Tournament>[] = [
		{ key: 'date', header: m.tournaments_column_date(), cell: dateCell },
		{ key: 'type', header: m.tournaments_column_type(), cell: typeCell },
		{ key: 'players', header: m.tournaments_column_players(), cell: playersCell },
		{ key: 'standings', header: m.organizers_column_pending(), cell: standingsCell }
	];
</script>

{#snippet dateCell(row: Tournament)}
	<a
		class="tabular-nums hover:underline"
		href={resolve('/(site)/(public)/tournaments/[id]', { id: String(row.id) })}
	>
		{formatDate(row.date)}
	</a>
{/snippet}

{#snippet typeCell(row: Tournament)}
	<a
		class="truncate hover:underline"
		href={resolve('/(site)/(public)/tournaments/[id]', { id: String(row.id) })}
	>
		{row.type}
	</a>
{/snippet}

{#snippet playersCell(row: Tournament)}
	<span class="tabular-nums">{row.players}</span>
{/snippet}

<!-- The winner doubles as the answer: an event that has one has standings. -->
{#snippet standingsCell(row: Tournament)}
	{#if row.winner}
		{@const winner = row.winner}
		<a
			class="truncate text-muted-foreground hover:underline"
			href={resolve('/(site)/(public)/players/[id]', { id: String(winner.playerId) })}
		>
			{winner.playerName}
		</a>
	{:else}
		<span class="text-warning">{m.organizers_no_standings()}</span>
	{/if}
{/snippet}

<div class="flex flex-col gap-6">
	<!-- Back to where the game is played, not to the organizer list: that list is
		 the contact CRM and answers a reader without an account with a login form.
		 Whoever has one still reaches it from the nav. -->
	<PageTitle
		title={detail?.data.name ?? m.organizers_title()}
		back={resolve('/where')}
		backLabel={m.where_title()}
	/>

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if loading || !detail}
		<Card><Skeleton class="h-24 w-full" /></Card>
	{:else}
		<Card>
			<div class="mb-4 flex items-center gap-3">
				<span
					class="flex size-11 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
				>
					<Store class="size-5" aria-hidden="true" />
				</span>
				<div class="flex min-w-0 flex-col leading-tight">
					<span class="truncate font-semibold">{detail.data.name}</span>
					<span class="text-xs text-muted-foreground tabular-nums">
						melee #{detail.data.meleeId}
					</span>
				</div>
			</div>

			<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
				<Stat label={m.organizers_column_events()} value={String(detail.summary.tournaments)} />
				<Stat label={m.organizers_stat_players()} value={String(detail.summary.players)} />
				<Stat
					label={m.organizers_stat_since()}
					value={detail.summary.firstEvent ? formatDate(detail.summary.firstEvent) : '—'}
				/>
				<Stat
					label={m.organizers_column_pending()}
					value={String(detail.summary.withoutStandings)}
				/>
			</div>

			{#if detail.data.links.length > 0}
				<div class="mt-4 flex flex-wrap gap-2">
					{#each detail.data.links as link (link)}
						<!-- Labelled by host: melee shows these as icons, and which network
							 a link belongs to is not something worth guessing at. -->
						<Button variant="outline" size="sm" href={link}>
							{#snippet trailingIcon()}
								<ExternalLink class="size-3.5" aria-hidden="true" />
							{/snippet}
							{hostOf(link)}
						</Button>
					{/each}
				</div>
			{/if}
		</Card>

		{#if canSeeContact}
			<Card>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div class="flex min-w-0 items-center gap-2">
						<Mail class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						{#if contact?.email}
							<a class="truncate hover:underline" href="mailto:{contact.email}">{contact.email}</a>
						{:else}
							<span class="text-sm text-muted-foreground">{m.organizers_no_email()}</span>
						{/if}
					</div>
				</div>
			</Card>
		{/if}

		{#if canWrite && draft}
			<Card>
				<div class="flex flex-col gap-4">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="font-semibold">{m.organizers_mail_title()}</h2>
						{#if draft.history.length > 0}
							<span class="text-xs text-muted-foreground">
								{m.organizers_mail_last({ date: formatDate(draft.history[0].sentAt) })}
							</span>
						{/if}
					</div>

					{#if blockedLabel}
						<p class="text-sm text-muted-foreground">{blockedLabel}</p>
					{:else}
						<p class="text-sm text-muted-foreground">
							{m.organizers_mail_to({ address: draft.data.to ?? '' })}
						</p>
						<Input
							label={m.organizers_mail_subject()}
							bind:value={subject}
							oninput={() => (edited = true)}
						/>
						<!-- Il messaggio per intero e modificabile: l'invio manuale esiste
							 perché una persona legga le parole prima che le legga uno
							 sconosciuto, e chi le legge deve poterle cambiare. -->
						<label class="flex flex-col gap-1">
							<span class="text-sm font-medium">{m.organizers_mail_body()}</span>
							<textarea
								class="scrollbar-visible min-h-72 w-full rounded-md border border-border bg-background p-3 font-mono text-xs leading-relaxed"
								bind:value={body}
								oninput={() => (edited = true)}></textarea>
						</label>
						{#if edited}
							<div>
								<Button
									variant="ghost"
									size="sm"
									onclick={() => {
										subject = draft?.data.subject ?? '';
										body = draft?.data.body ?? '';
										edited = false;
									}}
								>
									{m.organizers_mail_reset()}
								</Button>
							</div>
						{/if}
					{/if}

					<div class="flex flex-wrap items-center gap-2">
						<Button onclick={send} disabled={!!draft.data.blocked || sending}>
							{m.organizers_mail_send()}
						</Button>
					</div>

					{#if draft.history.length > 0}
						<div class="flex flex-col gap-2 border-t border-border pt-4">
							<span class="text-xs font-medium text-muted-foreground">
								{m.organizers_mail_history()}
							</span>
							{#each draft.history as sent (sent.id)}
								<div class="flex flex-wrap items-center justify-between gap-3 text-sm">
									<span class="text-muted-foreground tabular-nums">
										{formatDate(sent.sentAt)}
										·
										{m.organizers_mail_about({ count: sent.tournamentIds.length })}
									</span>

									{#if sent.outcome === 'yes'}
										<span class="text-sm text-success">
											{sent.reimportJobId
												? m.organizers_mail_yes_reimported()
												: m.organizers_mail_yes()}
										</span>
									{:else if sent.outcome === 'no'}
										<span class="text-sm text-muted-foreground">{m.organizers_mail_no()}</span>
									{:else}
										<!-- Solo finché non c'è una risposta: registrato l'esito, i
											 pulsanti lasciano il posto a quello che è successo. -->
										<span class="flex flex-wrap gap-2">
											<Button
												variant="outline"
												size="sm"
												disabled={recording !== null}
												onclick={() => record(sent.id, 'yes')}
											>
												{m.organizers_mail_answered_yes()}
											</Button>
											<Button
												variant="ghost"
												size="sm"
												disabled={recording !== null}
												onclick={() => record(sent.id, 'no')}
											>
												{m.organizers_mail_answered_no()}
											</Button>
										</span>
									{/if}
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</Card>
		{/if}

		<Card>
			<h2 class="mb-3 font-semibold">{m.organizers_events_title()}</h2>
			<Table {columns} rows={tournaments} rowKey={(row: Tournament) => row.id} />
		</Card>
	{/if}
</div>
