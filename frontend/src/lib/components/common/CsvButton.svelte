<script lang="ts" generics="T">
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import { m } from '$lib/paraglide/messages';
	import { downloadCsv, toCsv, type CsvColumn } from '$lib/csv';
	import { fileSlug } from '$lib/deck-export';
	import { track } from '$lib/usage';
	import Button from '$lib/components/common/Button.svelte';

	/** The rows as the table holds them right now; see csv.ts. */
	let { filename, columns, rows }: { filename: string; columns: CsvColumn<T>[]; rows: T[] } =
		$props();

	function download() {
		downloadCsv(fileSlug(filename), toCsv(columns, rows));
		track('export', { detail: 'csv' });
	}
</script>

<Button variant="outline" size="sm" disabled={rows.length === 0} onclick={download}>
	{#snippet leadingIcon()}
		<FileSpreadsheet class="size-4" aria-hidden="true" />
	{/snippet}
	{m.csv_export()}
</Button>
