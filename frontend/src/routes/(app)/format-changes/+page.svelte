<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { toastState } from '$lib/toast.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { FORMAT_CHANGE_KINDS } from '$shared/format_changes';
	import { FORMATS } from '$shared/tournaments';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import DatePicker from '$lib/components/common/DatePicker.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Change =
		Registry['format_changes.format_changes.index']['types']['response']['data'][number];
	type Option = { value: string; label: string };
	type Format = (typeof FORMATS)[number];
	type Kind = (typeof FORMAT_CHANGE_KINDS)[number];

	const canManage = $derived(permissionsState.has(PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE));

	let rows = $state<Change[]>([]);
	let loading = $state(true);
	let loadError = $state(false);
	let pendingDelete = $state<Change | null>(null);
	let saving = $state(false);

	/** The row being edited, or null while the form is adding a new one. */
	let editing = $state<Change | null>(null);
	let format = $state<Format>(FORMATS[FORMATS.length - 1]);
	let kind = $state<Kind>('suspension');
	let effectiveOn = $state<string>('');
	let cardName = $state('');
	let sourceUrl = $state('');
	let note = $state('');

	const options = (values: readonly string[]): Option[] =>
		values.map((value) => ({ value, label: value }));

	const selected = (value: string): Option[] => (value ? [{ value, label: value }] : []);
	const pick = (chosen: Option[]) => chosen.at(-1)?.value ?? '';

	/** The API caps a page at 100, so the whole list is read a page at a time. */
	const PER_PAGE = 100;

	async function load() {
		loading = true;
		const all: Change[] = [];

		for (let page = 1; ; page += 1) {
			const [result, error] = await api
				.request('format_changes.format_changes.index', { query: { page, perPage: PER_PAGE } })
				.safe();

			if (error) {
				loading = false;
				loadError = true;
				rows = [];
				return;
			}

			all.push(...result.data);
			// A short page is the last one. Asking for a count instead would trust a
			// total the list itself already reports by running out.
			if (result.data.length < PER_PAGE) break;
		}

		loading = false;
		loadError = false;
		rows = all;
	}

	$effect(() => {
		load();
	});

	function reset() {
		editing = null;
		format = FORMATS[FORMATS.length - 1];
		kind = 'suspension';
		effectiveOn = '';
		cardName = '';
		sourceUrl = '';
		note = '';
	}

	function edit(row: Change) {
		editing = row;
		format = row.format as Format;
		kind = row.kind;
		// The API answers with a full timestamp; the picker wants the day.
		effectiveOn = String(row.effectiveOn).slice(0, 10);
		cardName = row.cardName;
		sourceUrl = row.sourceUrl ?? '';
		note = row.note ?? '';
	}

	const complete = $derived(!!format && !!kind && !!effectiveOn && cardName.trim() !== '');

	async function save() {
		if (!complete || saving) return;
		saving = true;

		const body = {
			format,
			kind,
			effectiveOn,
			cardName: cardName.trim(),
			sourceUrl: sourceUrl.trim() || null,
			note: note.trim() || null
		};

		const [, error] = editing
			? await api
					.request('format_changes.format_changes.update', {
						params: { id: String(editing.id) },
						body
					})
					.safe()
			: await api.request('format_changes.format_changes.store', { body }).safe();

		saving = false;
		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}

		toastState.success(m.format_changes_saved());
		reset();
		await load();
	}

	async function remove() {
		const row = pendingDelete;
		if (!row) return;
		pendingDelete = null;

		const [, error] = await api
			.request('format_changes.format_changes.destroy', { params: { id: String(row.id) } })
			.safe();

		if (error) {
			toastState.error(m.common_error_generic());
			return;
		}
		toastState.success(m.format_changes_deleted());
		await load();
	}

	const columns: Column<Change>[] = [
		{ key: 'effectiveOn', header: m.format_changes_effective_on(), cell: effectiveCell },
		{ key: 'format', header: m.filter_format(), cell: formatCell },
		{ key: 'kind', header: m.format_changes_kind(), cell: kindCell },
		{ key: 'cardName', header: m.format_changes_card(), cell: cardCell },
		{ key: 'actions', header: '', cell: actionsCell }
	];
</script>

{#snippet effectiveCell(row: Change)}
	<span class="tabular-nums">{String(row.effectiveOn).slice(0, 10)}</span>
{/snippet}

{#snippet formatCell(row: Change)}
	{row.format}
{/snippet}

{#snippet kindCell(row: Change)}
	{row.kind}
{/snippet}

{#snippet cardCell(row: Change)}
	<div class="flex min-w-0 flex-col leading-tight">
		<span class="truncate">{row.cardName}</span>
		{#if row.note}
			<span class="truncate text-xs text-muted-foreground" title={row.note}>{row.note}</span>
		{/if}
	</div>
{/snippet}

{#snippet actionsCell(row: Change)}
	{#if canManage}
		<div class="flex justify-end gap-1">
			<Button variant="ghost" size="sm" onclick={() => edit(row)}>
				{#snippet leadingIcon()}<Pencil class="size-4" aria-hidden="true" />{/snippet}
				<span class="sr-only sm:not-sr-only">{m.common_edit()}</span>
			</Button>
			<Button variant="ghost" size="sm" onclick={() => (pendingDelete = row)}>
				{#snippet leadingIcon()}<Trash2 class="size-4" aria-hidden="true" />{/snippet}
				<span class="sr-only sm:not-sr-only">{m.common_delete()}</span>
			</Button>
		</div>
	{/if}
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.format_changes_title()} back={resolve('/dashboard')} />

	<p class="text-sm text-muted-foreground">{m.format_changes_intro()}</p>

	{#if canManage}
		<Card>
			<div class="flex flex-col gap-4">
				<h2 class="font-semibold">
					{editing ? m.format_changes_edit() : m.format_changes_add()}
				</h2>

				<!-- One column by default: this is six controls, and three of them are
					 pickers that open a list of their own. -->
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
					<Autocomplete
						label={m.filter_format()}
						single
						selected={selected(format)}
						fetcher={async () => options(FORMATS)}
						getId={(option: Option) => option.value}
						getLabel={(option: Option) => option.label}
						onchange={(next: Option[]) => (format = pick(next) as Format)}
					/>
					<Autocomplete
						label={m.format_changes_kind()}
						single
						selected={selected(kind)}
						fetcher={async () => options(FORMAT_CHANGE_KINDS)}
						getId={(option: Option) => option.value}
						getLabel={(option: Option) => option.label}
						onchange={(next: Option[]) => (kind = pick(next) as Kind)}
					/>
					<DatePicker
						label={m.format_changes_effective_on()}
						hint={m.format_changes_effective_hint()}
						bind:value={effectiveOn}
					/>
					<Input
						label={m.format_changes_card()}
						hint={m.format_changes_card_hint()}
						bind:value={cardName}
					/>
					<Input label={m.format_changes_source()} bind:value={sourceUrl} />
					<Input label={m.format_changes_note()} bind:value={note} />
				</div>

				<div class="flex flex-wrap gap-2">
					<Button onclick={save} disabled={!complete || saving}>
						{editing ? m.common_save() : m.format_changes_add()}
					</Button>
					{#if editing}
						<Button variant="outline" onclick={reset}>{m.common_cancel()}</Button>
					{/if}
				</div>
			</div>
		</Card>
	{/if}

	<Card>
		{#if loadError}
			<StateMessage state="error" />
		{:else}
			<Table {columns} {rows} rowKey={(row: Change) => row.id} {loading} />
		{/if}
	</Card>
</div>

<ConfirmDialog
	open={pendingDelete !== null}
	title={m.format_changes_delete_title()}
	message={m.format_changes_delete_message({ card: pendingDelete?.cardName ?? '' })}
	confirmLabel={m.common_delete()}
	destructive
	onConfirm={remove}
	onCancel={() => (pendingDelete = null)}
/>
