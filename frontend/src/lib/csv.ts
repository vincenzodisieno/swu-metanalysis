/**
 * Handing a report to a spreadsheet, a Discord post, or someone else's script.
 *
 * The data pages already hold their whole result set in memory - a meta table is
 * one row per archetype, not a page of a long list - so an export is a
 * serialisation of what is on screen rather than another request. That also
 * means the export always matches the filters the reader is looking at, which a
 * separate endpoint would have to be kept in step with by hand.
 */
export type CsvCell = string | number | null | undefined;

function escapeCell(value: CsvCell): string {
	if (value === null || value === undefined) return '';
	const text = String(value);
	// A field carrying a comma, a quote or a newline has to be quoted, and an
	// inner quote doubled. Leader names contain commas ("Cad Bane, Still Faster
	// Than You"), so this is the common case here, not the edge case.
	return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
	return [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');
}

/**
 * Prefixed with a UTF-8 BOM: without it Excel reads the file as the system
 * codepage and mangles every accented name, which is most of the European
 * player table.
 */
const BOM = '\ufeff';

export function downloadCsv(filename: string, content: string): void {
	const blob = new Blob([`${BOM}${content}`], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;

	// The anchor has to be in the document for the click to count as a user
	// navigation, and the object URL has to outlive it: revoking on the same
	// tick as the click cancels the download before the browser has read it.
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** `meta-2026-08-06.csv` - dated so successive exports do not overwrite. */
export function datedFilename(stem: string): string {
	return `${stem}-${new Date().toISOString().slice(0, 10)}.csv`;
}
