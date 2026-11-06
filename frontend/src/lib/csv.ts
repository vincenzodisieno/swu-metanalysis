/**
 * A table leaving the site as a CSV file.
 *
 * Built from the rows the page is already showing, so the file is exactly the
 * table on screen - its filters, its scope, its order - and needs no endpoint
 * of its own. Numbers go out as numbers with a dot, which every spreadsheet
 * reads; the byte-order mark is what makes Excel read the names as UTF-8
 * instead of turning "Îmwe" into noise.
 */

export type CsvColumn<T> = { label: string; value: (row: T) => string | number | null | undefined };

const cell = (value: string | number | null | undefined): string => {
	if (value === null || value === undefined) return '';
	const text = typeof value === 'number' ? String(Number(value.toFixed(4))) : value;
	return /[",\n\r;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
	return [
		columns.map((column) => cell(column.label)).join(','),
		...rows.map((row) => columns.map((column) => cell(column.value(row))).join(','))
	].join('\r\n');
}

export function downloadCsv(filename: string, text: string): void {
	const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
	link.click();
	URL.revokeObjectURL(url);
}
